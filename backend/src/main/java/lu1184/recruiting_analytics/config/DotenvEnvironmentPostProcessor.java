package lu1184.recruiting_analytics.config;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

/**
 * Loads key=value pairs from a local ".env" file, if one exists in the
 * current working directory, and exposes them as Spring properties.
 *
 * This lets application.properties reference variables such as
 * {@code ${DB_PASSWORD}} without requiring the developer to set an
 * operating-system environment variable by hand every time the backend
 * starts. The ".env" file itself is never committed to version control.
 */
public class DotenvEnvironmentPostProcessor implements EnvironmentPostProcessor {

    private static final String ENV_FILE_NAME = ".env";
    private static final String PROPERTY_SOURCE_NAME = "dotenv";

    @Override
    public void postProcessEnvironment(
            ConfigurableEnvironment environment,
            SpringApplication application) {

        Path envFile = Path.of(ENV_FILE_NAME);

        if (!Files.exists(envFile)) {
            return;
        }

        Map<String, Object> dotenvProperties = readEnvFile(envFile);

        if (!dotenvProperties.isEmpty()) {
            environment.getPropertySources()
                    .addFirst(new MapPropertySource(PROPERTY_SOURCE_NAME, dotenvProperties));
        }
    }

    private Map<String, Object> readEnvFile(Path envFile) {
        Map<String, Object> properties = new LinkedHashMap<>();

        try {
            for (String line : Files.readAllLines(envFile)) {
                String trimmedLine = line.trim();

                if (trimmedLine.isEmpty() || trimmedLine.startsWith("#")) {
                    continue;
                }

                int separatorIndex = trimmedLine.indexOf('=');

                if (separatorIndex <= 0) {
                    continue;
                }

                String key = trimmedLine.substring(0, separatorIndex).trim();
                String value = trimmedLine.substring(separatorIndex + 1).trim();

                if (!key.isEmpty()) {
                    properties.put(key, value);
                }
            }
        } catch (IOException e) {
            throw new IllegalStateException(
                "Unable to read " + ENV_FILE_NAME + " file", e);
        }

        return properties;
    }
}
