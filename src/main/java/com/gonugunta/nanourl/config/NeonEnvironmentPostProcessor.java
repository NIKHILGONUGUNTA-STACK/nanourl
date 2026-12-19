package com.gonugunta.nanourl.config;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

public class NeonEnvironmentPostProcessor implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String existingUrl = environment.getProperty("spring.datasource.url");
        if (existingUrl != null && existingUrl.startsWith("jdbc:")) {
            return;
        }

        Map<String, String> dotEnv = loadDotEnv();
        String databaseUrl = firstNonBlank(
                environment.getProperty("DATABASE_URL"),
                dotEnv.get("DATABASE_URL")
        );
        if (databaseUrl == null) {
            return;
        }

        Map<String, Object> props = new HashMap<>();
        JdbcCredentials pooled = parsePostgresUrl(databaseUrl);
        if (pooled != null) {
            props.put("spring.datasource.url", pooled.jdbcUrl());
            if (pooled.username() != null) {
                props.put("spring.datasource.username", pooled.username());
            }
            if (pooled.password() != null) {
                props.put("spring.datasource.password", pooled.password());
            }
        }

        String unpooledUrl = firstNonBlank(
                environment.getProperty("DATABASE_URL_UNPOOLED"),
                dotEnv.get("DATABASE_URL_UNPOOLED")
        );
        if (unpooledUrl != null) {
            JdbcCredentials direct = parsePostgresUrl(unpooledUrl);
            if (direct != null) {
                props.put("spring.flyway.url", direct.jdbcUrl());
                if (direct.username() != null) {
                    props.put("spring.flyway.user", direct.username());
                }
                if (direct.password() != null) {
                    props.put("spring.flyway.password", direct.password());
                }
            }
        }

        if (!props.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource("neonPostgres", props));
        }
    }

    static JdbcCredentials parsePostgresUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return null;
        }
        String trimmed = rawUrl.trim();
        if (trimmed.startsWith("jdbc:")) {
            return new JdbcCredentials(trimmed, null, null);
        }

        URI uri = URI.create(trimmed);
        String host = uri.getHost();
        if (host == null) {
            return null;
        }
        int port = uri.getPort();
        String path = uri.getPath() != null ? uri.getPath() : "";
        String query = uri.getRawQuery() != null ? "?" + uri.getRawQuery() : "";
        String jdbcUrl = "jdbc:postgresql://" + host + (port > 0 ? ":" + port : "") + path + query;

        String username = null;
        String password = null;
        String userInfo = uri.getRawUserInfo();
        if (userInfo != null && !userInfo.isEmpty()) {
            int colon = userInfo.indexOf(':');
            if (colon >= 0) {
                username = URLDecoder.decode(userInfo.substring(0, colon), StandardCharsets.UTF_8);
                password = URLDecoder.decode(userInfo.substring(colon + 1), StandardCharsets.UTF_8);
            } else {
                username = URLDecoder.decode(userInfo, StandardCharsets.UTF_8);
            }
        }

        return new JdbcCredentials(jdbcUrl, username, password);
    }

    private Map<String, String> loadDotEnv() {
        Map<String, String> result = new HashMap<>();
        for (String filename : new String[]{".env", ".env.local"}) {
            Path path = Path.of(filename);
            if (!Files.isRegularFile(path)) {
                continue;
            }
            try {
                for (String line : Files.readAllLines(path, StandardCharsets.UTF_8)) {
                    String trimmed = line.trim();
                    if (trimmed.isEmpty() || trimmed.startsWith("#")) {
                        continue;
                    }
                    int eq = trimmed.indexOf('=');
                    if (eq <= 0) {
                        continue;
                    }
                    String key = trimmed.substring(0, eq).trim();
                    String value = trimmed.substring(eq + 1).trim();
                    if ((value.startsWith("\"") && value.endsWith("\""))
                            || (value.startsWith("'") && value.endsWith("'"))) {
                        value = value.substring(1, value.length() - 1);
                    }
                    result.putIfAbsent(key, value);
                }
            } catch (IOException ignored) {
                // Ignore unreadable env files
            }
        }
        return result;
    }

    private String firstNonBlank(String a, String b) {
        if (a != null && !a.isBlank()) return a;
        if (b != null && !b.isBlank()) return b;
        return null;
    }

    record JdbcCredentials(String jdbcUrl, String username, String password) {
    }
}
