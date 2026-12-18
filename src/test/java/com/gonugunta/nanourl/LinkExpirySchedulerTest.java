package com.gonugunta.nanourl;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import com.gonugunta.nanourl.entity.ShortUrl;
import com.gonugunta.nanourl.repository.ShortUrlRepository;
import com.gonugunta.nanourl.service.LinkExpiryScheduler;

@SpringBootTest
class LinkExpirySchedulerTest {

    @Autowired
    private ShortUrlRepository shortUrlRepository;

    @Autowired
    private LinkExpiryScheduler linkExpiryScheduler;

    @Test
    void deactivatesExpiredLinksAndKeepsValidLinksActive() {
        ShortUrl expired = new ShortUrl();
        expired.setShortCode("expCleanup01");
        expired.setOriginalUrl("https://example.com/expired");
        expired.setActive(true);
        expired.setExpiresAt(Instant.now().minusSeconds(120));
        shortUrlRepository.saveAndFlush(expired);

        ShortUrl valid = new ShortUrl();
        valid.setShortCode("valCleanup01");
        valid.setOriginalUrl("https://example.com/valid");
        valid.setActive(true);
        valid.setExpiresAt(Instant.now().plusSeconds(3600));
        shortUrlRepository.saveAndFlush(valid);

        int count = linkExpiryScheduler.deactivateExpiredLinks();
        assertThat(count).isGreaterThanOrEqualTo(1);

        assertThat(shortUrlRepository.findByShortCode("expCleanup01").orElseThrow().isActive()).isFalse();
        assertThat(shortUrlRepository.findByShortCode("valCleanup01").orElseThrow().isActive()).isTrue();
    }
}
