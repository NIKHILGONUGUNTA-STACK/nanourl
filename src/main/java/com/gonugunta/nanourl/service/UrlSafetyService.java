package com.gonugunta.nanourl.service;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Locale;
import java.util.Set;

import org.springframework.stereotype.Service;

import com.gonugunta.nanourl.exception.BlockedUrlException;

@Service
public class UrlSafetyService {

    private static final Set<String> BLOCKED_HOSTS = Set.of(
            "localhost",
            "127.0.0.1",
            "0.0.0.0",
            "::1",
            "169.254.169.254",
            "metadata.google.internal"
    );

    public void validateDestinationUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            throw new BlockedUrlException("Destination URL is required");
        }

        URI uri;
        try {
            uri = URI.create(rawUrl.trim());
        } catch (IllegalArgumentException ex) {
            throw new BlockedUrlException("Destination URL is malformed");
        }

        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
        if (!"http".equals(scheme) && !"https".equals(scheme)) {
            throw new BlockedUrlException("Only HTTP and HTTPS destinations are allowed");
        }

        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new BlockedUrlException("Destination URL must include a valid host");
        }

        String normalizedHost = host.toLowerCase(Locale.ROOT);
        if (BLOCKED_HOSTS.contains(normalizedHost) || normalizedHost.endsWith(".local") || normalizedHost.endsWith(".internal")) {
            throw new BlockedUrlException("Internal or private network destinations are not permitted");
        }

        if (isIpLiteralPrivateOrLoopback(normalizedHost)) {
            throw new BlockedUrlException("Private or loopback IP destinations are not permitted");
        }
    }

    private boolean isIpLiteralPrivateOrLoopback(String host) {
        // Only inspect literal IP strings; avoid DNS resolution on user input.
        if (!host.matches("^[0-9.:\\[\\]]+$")) {
            return false;
        }
        String stripped = host.replace("[", "").replace("]", "");
        try {
            InetAddress address = InetAddress.getByName(stripped);
            return address.isAnyLocalAddress()
                    || address.isLoopbackAddress()
                    || address.isLinkLocalAddress()
                    || address.isSiteLocalAddress();
        } catch (UnknownHostException ex) {
            return false;
        }
    }
}
