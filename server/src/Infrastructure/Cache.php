<?php

declare(strict_types=1);

namespace AwbbFan\Infrastructure;

use PDO;
use Throwable;

/**
 * SQLite cache for everything fetched from awbb.be.
 *
 * - fresh entries are returned as is;
 * - expired entries are returned immediately and refreshed after the response
 *   has been sent (stale-while-revalidate);
 * - a lock row makes concurrent requests share one upstream call (single flight);
 * - if the upstream call fails, the last good value is served (stale-if-error).
 */
final class Cache
{
    /** How long an expired entry may still be served. */
    public const STALE_FOR = 7 * 86400;

    private PDO $db;

    /** @var list<callable> work to run after the response is sent */
    private static array $deferred = [];

    public function __construct(string $file, private readonly Clock $clock = new Clock())
    {
        $dir = dirname($file);
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $this->db = new PDO('sqlite:' . $file, options: [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $this->db->exec('PRAGMA journal_mode = WAL');
        $this->db->exec('PRAGMA busy_timeout = 5000');
        $this->db->exec('PRAGMA synchronous = NORMAL');
        $this->db->exec(<<<SQL
            CREATE TABLE IF NOT EXISTS cache (
                key TEXT PRIMARY KEY,
                value BLOB NOT NULL,
                fetched_at INTEGER NOT NULL,
                expires_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS locks (
                key TEXT PRIMARY KEY,
                until INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS upstream_log (
                id INTEGER PRIMARY KEY,
                at INTEGER NOT NULL,
                path TEXT NOT NULL,
                status INTEGER NOT NULL,
                ms INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS upstream_log_at ON upstream_log (at);
            SQL);
    }

    /** @return array{value: mixed, fetched_at: int, expires_at: int}|null */
    public function read(string $key): ?array
    {
        $st = $this->db->prepare('SELECT value, fetched_at, expires_at FROM cache WHERE key = ?');
        $st->execute([$key]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }
        return [
            'value' => unserialize($row['value'], ['allowed_classes' => false]),
            'fetched_at' => (int) $row['fetched_at'],
            'expires_at' => (int) $row['expires_at'],
        ];
    }

    public function write(string $key, mixed $value, int $ttl): void
    {
        $now = $this->clock->now();
        $st = $this->db->prepare('INSERT OR REPLACE INTO cache (key, value, fetched_at, expires_at) VALUES (?, ?, ?, ?)');
        $st->bindValue(1, $key);
        $st->bindValue(2, serialize($value), PDO::PARAM_LOB);
        $st->bindValue(3, $now, PDO::PARAM_INT);
        $st->bindValue(4, $now + $ttl, PDO::PARAM_INT);
        $st->execute();
    }

    public function forget(string $key): void
    {
        $this->db->prepare('DELETE FROM cache WHERE key = ?')->execute([$key]);
    }

    /** Takes a lock for `$seconds`; false if someone else holds it. */
    public function lock(string $key, int $seconds = 30): bool
    {
        $now = $this->clock->now();
        $this->db->prepare('DELETE FROM locks WHERE key = ? AND until < ?')->execute([$key, $now]);
        $st = $this->db->prepare('INSERT OR IGNORE INTO locks (key, until) VALUES (?, ?)');
        $st->execute([$key, $now + $seconds]);
        return $st->rowCount() === 1;
    }

    public function unlock(string $key): void
    {
        $this->db->prepare('DELETE FROM locks WHERE key = ?')->execute([$key]);
    }

    /**
     * Returns the cached value for `$key`, loading it with `$load` when needed.
     *
     * @template T
     * @param callable(): T $load
     * @param int|callable(T): int $ttl seconds, or a function of the loaded value
     * @return T
     */
    public function remember(string $key, int|callable $ttl, callable $load): mixed
    {
        $hit = $this->read($key);
        $now = $this->clock->now();

        if ($hit && $hit['expires_at'] > $now) {
            return $hit['value'];
        }

        if ($hit && $hit['expires_at'] + self::STALE_FOR > $now) {
            // Serve stale now, refresh once after the response.
            if ($this->lock($key)) {
                self::defer(function () use ($key, $ttl, $load): void {
                    try {
                        $this->store($key, $ttl, $load());
                    } catch (Throwable) {
                        // keep serving the stale value
                    } finally {
                        $this->unlock($key);
                    }
                });
            }
            return $hit['value'];
        }

        // Nothing usable: load now, but only one request at a time per key.
        if (!$this->lock($key)) {
            for ($i = 0; $i < 40; $i++) {
                usleep(250_000);
                $again = $this->read($key);
                if ($again && $again['expires_at'] > $this->clock->now()) {
                    return $again['value'];
                }
            }
        }
        try {
            $value = $load();
            $this->store($key, $ttl, $value);
            return $value;
        } catch (Throwable $e) {
            if ($hit) {
                return $hit['value']; // stale-if-error, however old
            }
            throw $e;
        } finally {
            $this->unlock($key);
        }
    }

    private function store(string $key, int|callable $ttl, mixed $value): void
    {
        $this->write($key, $value, is_int($ttl) ? $ttl : $ttl($value));
    }

    // ---------- upstream accounting ----------

    public function logUpstream(string $path, int $status, int $ms): void
    {
        $this->db->prepare('INSERT INTO upstream_log (at, path, status, ms) VALUES (?, ?, ?, ?)')
            ->execute([$this->clock->now(), $path, $status, $ms]);
        if (random_int(1, 200) === 1) {
            $this->db->prepare('DELETE FROM upstream_log WHERE at < ?')->execute([$this->clock->now() - 30 * 86400]);
        }
    }

    /**
     * Calls logged in the last `$seconds`, optionally only those whose label
     * starts with `$prefix` (e.g. "vbl:"), or all others when `$exclude` is set.
     */
    public function upstreamCallsSince(int $seconds, string $prefix = '', bool $exclude = false): int
    {
        $like = $prefix === '' ? '' : ($exclude ? ' AND path NOT LIKE ?' : ' AND path LIKE ?');
        $st = $this->db->prepare('SELECT COUNT(*) FROM upstream_log WHERE at >= ?' . $like);
        $st->execute($prefix === '' ? [$this->clock->now() - $seconds] : [$this->clock->now() - $seconds, $prefix . '%']);
        return (int) $st->fetchColumn();
    }

    /** @return list<array{path: string, calls: int}> */
    public function upstreamStats(int $seconds): array
    {
        $st = $this->db->prepare(
            'SELECT path, COUNT(*) AS calls FROM upstream_log WHERE at >= ? GROUP BY path ORDER BY calls DESC'
        );
        $st->execute([$this->clock->now() - $seconds]);
        return array_map(fn ($r) => ['path' => $r['path'], 'calls' => (int) $r['calls']], $st->fetchAll(PDO::FETCH_ASSOC));
    }

    // ---------- deferred work ----------

    public static function defer(callable $work): void
    {
        self::$deferred[] = $work;
    }

    /** Runs deferred work; call after the response has been flushed. */
    public static function runDeferred(): void
    {
        while ($work = array_shift(self::$deferred)) {
            $work();
        }
    }
}
