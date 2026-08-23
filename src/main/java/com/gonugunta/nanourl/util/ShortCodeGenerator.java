package com.gonugunta.nanourl.util;

import java.security.SecureRandom;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class ShortCodeGenerator {

    private static final String ALPHABET =
            "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final int codeLength;

    public ShortCodeGenerator(
            @Value("${nanourl.short-code.length:12}") int codeLength) {

        if (codeLength <= 0) {
            throw new IllegalArgumentException(
                    "Short code length must be greater than zero"
            );
        }

        this.codeLength = codeLength;
    }

    public String generate() {

        StringBuilder shortCode = new StringBuilder(codeLength);

        for (int i = 0; i < codeLength; i++) {
            int index = SECURE_RANDOM.nextInt(ALPHABET.length());

            shortCode.append(ALPHABET.charAt(index));
        }

        return shortCode.toString();
    }
}