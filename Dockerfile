FROM maven:3.9.11-eclipse-temurin-25 AS build
WORKDIR /app

COPY pom.xml .
COPY .mvn .mvn
COPY mvnw .
RUN mvn -B -q dependency:go-offline

COPY src src
RUN mvn -B -DskipTests package

FROM eclipse-temurin:25-jre-alpine
WORKDIR /app

RUN addgroup -S nanourl && adduser -S nanourl -G nanourl
COPY --from=build /app/target/*.jar app.jar
USER nanourl

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
