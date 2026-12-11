# Multi-stage build for the Spring Boot backend.
#
# Stage 1 ("build") has the full JDK and Maven and compiles the jar.
# Stage 2 (the final image) has only a Java runtime and the jar, so the
# image is smaller and contains no source code or build tools.

# ---------- Stage 1: build ----------
# Maven 3.9.16 is the version pinned in .mvn/wrapper/maven-wrapper.properties;
# eclipse-temurin-21 matches <java.version>21</java.version> in pom.xml.
FROM maven:3.9.16-eclipse-temurin-21 AS build
WORKDIR /workspace

# Copy pom.xml on its own first and download dependencies. Docker caches each
# step, so as long as pom.xml is unchanged this slow step is reused and only
# the steps below re-run when you edit Java code.
COPY pom.xml .
RUN mvn -B -q dependency:go-offline

# Now copy the source and build the executable jar. Tests are skipped here;
# run them with mvnw on your machine instead.
COPY src ./src
RUN mvn -B -q -DskipTests package

# ---------- Stage 2: runtime ----------
FROM eclipse-temurin:21-jre
WORKDIR /app

# Run as an unprivileged user instead of root.
RUN useradd --system --create-home spring
USER spring

# Only the built jar is copied from the build stage. spring-boot-devtools is an
# optional dependency, so it is not inside this jar.
COPY --from=build /workspace/target/cs348project-*.jar app.jar

# Spring Boot listens on 8080, the port Cloud Run sends requests to.
EXPOSE 8080

# No secrets are baked in: the database settings come from environment
# variables set on the Cloud Run service (see README, "Cloud deployment").
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
