package com.gonugunta.nanourl.service;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import com.gonugunta.nanourl.dto.request.CreateShortUrlRequest;
import com.gonugunta.nanourl.dto.request.UpdateShortUrlRequest;
import com.gonugunta.nanourl.dto.response.UrlDetailsResponse;
import com.gonugunta.nanourl.dto.response.UrlResponse;
import com.gonugunta.nanourl.entity.ShortUrl;
import com.gonugunta.nanourl.exception.ShortUrlExpiredException;
import com.gonugunta.nanourl.exception.ShortUrlInactiveException;
import com.gonugunta.nanourl.exception.ShortUrlNotFoundException;
import com.gonugunta.nanourl.repository.ShortUrlRepository;
import com.gonugunta.nanourl.util.ShortCodeGenerator;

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
        verify(shortUrlRepository).saveAndFlush(shortUrlCaptor.capture());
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
        verify(shortUrlRepository).saveAndFlush(any(ShortUrl.class));
    }

    @Test
    void retriesAfterConcurrentUniqueConstraintViolation() {
        when(shortCodeGenerator.generate()).thenReturn("raceCode1234", "freeCode4567");
        when(shortUrlRepository.existsByShortCode(any())).thenReturn(false);
        when(shortUrlRepository.saveAndFlush(any(ShortUrl.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key"))
                .thenAnswer(invocation -> invocation.getArgument(0));

        UrlResponse response = shortUrlService.createShortUrl(new CreateShortUrlRequest("https://example.com"));

        assertThat(response.shortCode()).isEqualTo("freeCode4567");
        verify(shortCodeGenerator, times(2)).generate();
        verify(shortUrlRepository, times(2)).saveAndFlush(any(ShortUrl.class));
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
    void derivesPublicOriginFromRequestWhenBaseUrlDefaultsToLocalhost() {
        ShortUrlService localhostService = new ShortUrlService(
                shortUrlRepository,
                shortCodeGenerator,
                "http://localhost:8080",
                3
        );
        when(shortCodeGenerator.generate()).thenReturn("Ab3Xy9");
        when(shortUrlRepository.existsByShortCode("Ab3Xy9")).thenReturn(false);

        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/urls");
        request.setScheme("https");
        request.setServerName("nanourl-fvfj.onrender.com");
        request.setServerPort(443);
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
        try {
            UrlResponse response = localhostService.createShortUrl(new CreateShortUrlRequest("https://example.com"));
            assertThat(response.shortUrl()).isEqualTo("https://nanourl-fvfj.onrender.com/Ab3Xy9");
        } finally {
            RequestContextHolder.resetRequestAttributes();
        }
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
    void throwsExpiredExceptionWhenShortUrlIsExpired() {
        ShortUrl shortUrl = new ShortUrl();
        shortUrl.setShortCode("expiredCode");
        shortUrl.setOriginalUrl("https://example.com");
        shortUrl.setActive(true);
        shortUrl.setExpiresAt(Instant.now().minusSeconds(60));
        when(shortUrlRepository.findByShortCode("expiredCode")).thenReturn(Optional.of(shortUrl));

        assertThatThrownBy(() -> shortUrlService.resolveShortUrl("expiredCode"))
                .isInstanceOf(ShortUrlExpiredException.class);
    }

    @Test
    void resolvesActiveShortUrlAndRecordsClick() {
        ShortUrl shortUrl = new ShortUrl();
        shortUrl.setShortCode("activeCode");
        shortUrl.setOriginalUrl("https://example.com");
        shortUrl.setActive(true);
        when(shortUrlRepository.findByShortCode("activeCode")).thenReturn(Optional.of(shortUrl));

        assertThat(shortUrlService.resolveShortUrl("activeCode")).isEqualTo("https://example.com");
        verify(shortUrlRepository).recordClick(eq(null), any(Instant.class));
    }

    @Test
    void updatesAndClearsExpirationOnShortUrl() {
        ShortUrl shortUrl = new ShortUrl();
        shortUrl.setShortCode("editCode1234");
        shortUrl.setOriginalUrl("https://example.com");
        shortUrl.setActive(true);
        shortUrl.setExpiresAt(Instant.now().plusSeconds(3600));
        when(shortUrlRepository.findByShortCode("editCode1234")).thenReturn(Optional.of(shortUrl));
        when(shortUrlRepository.saveAndFlush(any(ShortUrl.class))).thenAnswer(invocation -> invocation.getArgument(0));

        UrlDetailsResponse updated = shortUrlService.updateShortUrl(
                "editCode1234",
                new UpdateShortUrlRequest("https://updated.example.com", false, null, true)
        );

        assertThat(updated.originalUrl()).isEqualTo("https://updated.example.com");
        assertThat(updated.active()).isFalse();
        assertThat(updated.expiresAt()).isNull();
    }

    @Test
    void throwsNotFoundWhenDeactivatingMissingShortUrl() {
        when(shortUrlRepository.findByShortCode("missingCode")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> shortUrlService.deactivateShortUrl("missingCode"))
                .isInstanceOf(ShortUrlNotFoundException.class);
    }
}
