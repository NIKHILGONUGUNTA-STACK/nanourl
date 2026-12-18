package com.gonugunta.nanourl.service;

import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.gonugunta.nanourl.repository.ShortUrlRepository;

@Component
public class LinkExpiryScheduler {

    private static final Logger log = LoggerFactory.getLogger(LinkExpiryScheduler.class);

    private final ShortUrlRepository shortUrlRepository;

    public LinkExpiryScheduler(ShortUrlRepository shortUrlRepository) {
        this.shortUrlRepository = shortUrlRepository;
    }

    @Scheduled(fixedDelayString = "${nanourl.cleanup.interval-ms:300000}")
    @Transactional
    public int deactivateExpiredLinks() {
        int updated = shortUrlRepository.deactivateExpiredLinks(Instant.now());
        if (updated > 0) {
            log.info("Deactivated {} expired short URLs", updated);
        }
        return updated;
    }
}
