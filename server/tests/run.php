<?php

declare(strict_types=1);

// Minimal test runner (no PHPUnit needed): php server/tests/run.php
// Each tests/*Test.php returns an array of name => closure.

require __DIR__ . '/../autoload.php';

function check(bool $ok, string $message = 'assertion failed'): void
{
    if (!$ok) {
        throw new RuntimeException($message);
    }
}

function same(mixed $expected, mixed $actual, string $message = ''): void
{
    if ($expected !== $actual) {
        throw new RuntimeException(($message ? "$message: " : '') . 'expected ' . var_export($expected, true) . ', got ' . var_export($actual, true));
    }
}

$failed = 0;
$passed = 0;
foreach (glob(__DIR__ . '/*Test.php') as $file) {
    foreach (require $file as $name => $test) {
        try {
            $test();
            $passed++;
        } catch (Throwable $e) {
            $failed++;
            echo "✘ " . basename($file, '.php') . " › $name\n    " . $e->getMessage() . "\n";
        }
    }
}
echo "$passed passed, $failed failed\n";
exit($failed ? 1 : 0);
