package com.gonugunta.nanourl.service;

import com.gonugunta.nanourl.dto.request.CreateShortUrlRequest;
import com.gonugunta.nanourl.dto.response.UrlResponse;
import com.gonugunta.nanourl.entity.ShortUrl;
import com.gonugunta.nanourl.exception.ShortUrlInactiveException;
import com.gonugunta.nanourl.repository.ShortUrlRepository;
import com.gonugunta.nanourl.util.ShortCodeGenerator;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

class ShortUrlServiceTest {

    private final ShortUrlRepository shortUrlRepository = mock(ShortUrlRepository.class);
    private final ShortCodeGenerator shortCodeGenerator = mock(ShortCodeGenerator.class);
    private final ShortUrlService shortUrlService = new ShortUrlService(
            shortUrlRepository,
            shortCodeGenerator,
            "https://n.example",
            3
    );

    @Test
    void createsShortUrl() {
        when(shortCodeGenerator.generate()).thenReturn("Ab3Xy9KlmN2Q");
        when(shortUrlRepository.existsByShortCode("Ab3Xy9KlmN2Q")).thenReturn(false);

        UrlResponse response = shortUrlService.createShortUrl(new CreateShortUrlRequest("https://example.com"));

        ArgumentCaptor<ShortUrl> shortUrlCaptor = ArgumentCaptor.forClass(ShortUrl.class);
        verify(shortUrlRepository).save(shortUrlCaptor.capture());
        assertThat(shortUrlCaptor.getValue().getShortCode()).isEqualTo("Ab3Xy9KlmN2Q");
        assertThat(shortUrlCaptor.getValue().getOriginalUrl()).isEqualTo("https://example.com");
        assertThat(response).isEqualTo(new UrlResponse("Ab3Xy9KlmN2Q", "https://n.example/Ab3Xy9KlmN2Q"));
    }

    @Test
    void retriesAfterCollision() {
        when(shortCodeGenerator.generate()).thenReturn("takenCode123", "freeCode4567");
        when(shortUrlRepository.existsByShortCode("takenCode123")).thenReturn(true);
        when(shortUrlRepository.existsByShortCode("freeCode4567")).thenReturn(false);

        UrlResponse response = shortUrlService.createShortUrl(new CreateShortUrlRequest("https://example.com"));

        assertThat(response.shortCode()).isEqualTo("freeCode4567");
        verify(shortCodeGenerator, times(2)).generate();
        verify(shortUrlRepository).save(org.mockito.ArgumentMatchers.any(ShortUrl.class));
    }

    @Test
    void failsWhenRetryLimitIsReached() {
        when(shortCodeGenerator.generate()).thenReturn("takenCode123");
        when(shortUrlRepository.existsByShortCode("takenCode123")).thenReturn(true);

        assertThatThrownBy(() -> shortUrlService.createShortUrl(new CreateShortUrlRequest("https://example.com")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Unable to generate a unique short code");

        verify(shortCodeGenerator, times(3)).generate();
    }

    @Test
    void constructsResponseUsingConfiguredBaseUrl() {
        when(shortCodeGenerator.generate()).thenReturn("Ab3Xy9KlmN2Q");
        when(shortUrlRepository.existsByShortCode("Ab3Xy9KlmN2Q")).thenReturn(false);

        UrlResponse response = shortUrlService.createShortUrl(new CreateShortUrlRequest("https://example.com"));

        assertThat(response.shortUrl()).isEqualTo("https://n.example/Ab3Xy9KlmN2Q");
    }

    @Test
    void throwsInactiveExceptionWhenShortUrlIsInactive() {
        ShortUrl shortUrl = new ShortUrl();
        shortUrl.setShortCode("inactiveCode");
        shortUrl.setOriginalUrl("https://example.com");
        shortUrl.setActive(false);
        when(shortUrlRepository.findByShortCode("inactiveCode")).thenReturn(Optional.of(shortUrl));

        assertThatThrownBy(() -> shortUrlService.resolveShortUrl("inactiveCode"))
                .isInstanceOf(ShortUrlInactiveException.class);
    }

    @Test
    void resolvesActiveShortUrl() {
        ShortUrl shortUrl = new ShortUrl();
        shortUrl.setShortCode("activeCode");
        shortUrl.setOriginalUrl("https://example.com");
        shortUrl.setActive(true);
        when(shortUrlRepository.findByShortCode("activeCode")).thenReturn(Optional.of(shortUrl));

        assertThat(shortUrlService.resolveShortUrl("activeCode")).isEqualTo("https://example.com");
    }
}
