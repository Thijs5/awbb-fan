<?php

declare(strict_types=1);

// PSR-4 style autoloader: AwbbFan\Foo\Bar → src/Foo/Bar.php. No Composer needed.
spl_autoload_register(function (string $class): void {
    if (str_starts_with($class, 'AwbbFan\\')) {
        $file = __DIR__ . '/src/' . str_replace('\\', '/', substr($class, 8)) . '.php';
        if (is_file($file)) {
            require $file;
        }
    }
});
