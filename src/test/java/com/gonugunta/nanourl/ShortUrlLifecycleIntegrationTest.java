package com.gonugunta.nanourl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import com.gonugunta.nanourl.dto.request.CreateShortUrlRequest;
import com.gonugunta.nanourl.dto.request.UpdateShortUrlRequest;
import com.gonugunta.nanourl.dto.response.UrlDetailsResponse;
import com.gonugunta.nanourl.dto.response.UrlResponse;
import com.gonugunta.nanourl.exception.ShortUrlInactiveException;
import com.gonugunta.nanourl.service.ShortUrlService;

@SpringBootTest
class ShortUrlLifecycleIntegrationTest {

    @Autowired
    private ShortUrlService shortUrlService;

    @Test
    void createsResolvesUpdatesAndDeactivatesShortUrl() {
        UrlResponse created = shortUrlService.createShortUrl(
                new CreateShortUrlRequest("https://example.com/landing")
        );

        String resolved = shortUrlService.resolveShortUrl(created.shortCode());
        assertThat(resolved).isEqualTo("https://example.com/landing");

        UrlDetailsResponse detailsAfterClick = shortUrlService.getShortUrl(created.shortCode());
        assertThat(detailsAfterClick.clickCount()).isEqualTo(1L);
        assertThat(detailsAfterClick.lastAccessedAt()).isNotNull();
        assertThat(detailsAfterClick.active()).isTrue();

        UrlDetailsResponse updated = shortUrlService.updateShortUrl(
                created.shortCode(),
                new UpdateShortUrlRequest("https://example.com/updated", null, null, null)
        );
        assertThat(updated.originalUrl()).isEqualTo("https://example.com/updated");

        shortUrlService.deactivateShortUrl(created.shortCode());
        assertThatThrownBy(() -> shortUrlService.resolveShortUrl(created.shortCode()))
                .isInstanceOf(ShortUrlInactiveException.class);
    }
}
