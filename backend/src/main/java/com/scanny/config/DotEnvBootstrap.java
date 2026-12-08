package com.scanny.config;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Loads selected keys from nearby {@code .env} files into system properties when missing.
 * Keeps Pexels photo search working even if the JVM was started without start-dev env injection.
 */
public final class DotEnvBootstrap {

    private static final Logger log = LoggerFactory.getLogger(DotEnvBootstrap.class);

    private static final List<String> KEYS = List.of(
            "PEXELS_API_KEY",
            "WHATSAPP_ENABLED",
            "WHATSAPP_API_URL",
            "WHATSAPP_API_TOKEN",
            "WHATSAPP_FROM_NUMBER",
            "SCAN_BASE_URL"
    );

    private DotEnvBootstrap() {
    }

    public static void load() {
        Path cwd = Path.of("").toAbsolutePath().normalize();
        loadFile(cwd.resolve(".env"));
        if (cwd.getParent() != null) {
            loadFile(cwd.getParent().resolve(".env"));
        }
    }

    private static void loadFile(Path path) {
        if (path == null || !Files.isRegularFile(path)) {
            return;
        }
        try {
            for (String line : Files.readAllLines(path)) {
                String trimmed = line.trim();
                if (trimmed.isEmpty() || trimmed.startsWith("#") || !trimmed.contains("=")) {
                    continue;
                }
                int eq = trimmed.indexOf('=');
                String key = trimmed.substring(0, eq).trim();
                if (!KEYS.contains(key) || hasValue(key)) {
                    continue;
                }
                String value = trimmed.substring(eq + 1).trim();
                if ((value.startsWith("\"") && value.endsWith("\""))
                        || (value.startsWith("'") && value.endsWith("'"))) {
                    value = value.substring(1, value.length() - 1);
                }
                if (value.isBlank()) {
                    continue;
                }
                System.setProperty(key, value);
                log.info("Loaded {} from {}", key, path.getFileName());
            }
        } catch (IOException ex) {
            log.warn("Could not read {}: {}", path, ex.getMessage());
        }
    }

    private static boolean hasValue(String key) {
        String env = System.getenv(key);
        if (env != null && !env.isBlank()) {
            return true;
        }
        String prop = System.getProperty(key);
        return prop != null && !prop.isBlank();
    }
}
