package com.agrirent.common.util;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

/**
 * Generates readable, unique-enough business reference codes (e.g. BK-20261219-8F3A9C).
 * Database unique constraints remain the authoritative uniqueness guarantee.
 */
public final class ReferenceCodeGenerator {

    private static final String ALPHABET = "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.BASIC_ISO_DATE;
    private static final SecureRandom RANDOM = new SecureRandom();

    private ReferenceCodeGenerator() {
    }

    public static String generate(String prefix) {
        String datePart = LocalDate.now().format(DATE_FORMAT);
        StringBuilder suffix = new StringBuilder(6);
        for (int i = 0; i < 6; i++) {
            suffix.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return prefix + "-" + datePart + "-" + suffix;
    }
}
