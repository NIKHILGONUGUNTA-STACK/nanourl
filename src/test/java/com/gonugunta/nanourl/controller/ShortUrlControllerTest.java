package com.gonugunta.nanourl.controller;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.gonugunta.nanourl.dto.request.CreateShortUrlRequest;
import com.gonugunta.nanourl.dto.request.UpdateShortUrlRequest;
import com.gonugunta.nanourl.dto.response.UrlDetailsResponse;
import com.gonugunta.nanourl.dto.response.UrlResponse;
import com.gonugunta.nanourl.security.JwtService;
import com.gonugunta.nanourl.security.RateLimitService;
import com.gonugunta.nanourl.service.ApiKeyService;
import com.gonugunta.nanourl.service.ShortUrlService;

@WebMvcTest(ShortUrlController.class)
class ShortUrlControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ShortUrlService shortUrlService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private RateLimitService rateLimitService;

    @MockitoBean
    private ApiKeyService apiKeyService;

    @Test
    void createsShortUrl() throws Exception {
        UrlResponse response = new UrlResponse("Ab3Xy9KlmN2Q", "http://localhost:8080/Ab3Xy9KlmN2Q");
        when(shortUrlService.createShortUrl(new CreateShortUrlRequest("https://example.com"), null))
                .thenReturn(response);

        mockMvc.perform(post("/api/v1/urls")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"url\":\"https://example.com\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.shortCode").value("Ab3Xy9KlmN2Q"))
                .andExpect(jsonPath("$.shortUrl").value("http://localhost:8080/Ab3Xy9KlmN2Q"));

        verify(shortUrlService).createShortUrl(new CreateShortUrlRequest("https://example.com"), null);
    }

    @Test
    void getsShortUrlDetails() throws Exception {
        Instant now = Instant.parse("2026-12-18T12:00:00Z");
        UrlDetailsResponse details = new UrlDetailsResponse(
                "Ab3Xy9KlmN2Q",
                "http://localhost:8080/Ab3Xy9KlmN2Q",
                "https://example.com",
                true,
                42L,
                null,
                now,
                now,
                now,
                null,
                null,
                null,
                null
        );
        when(shortUrlService.getShortUrl("Ab3Xy9KlmN2Q", null)).thenReturn(details);

        mockMvc.perform(get("/api/v1/urls/Ab3Xy9KlmN2Q"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shortCode").value("Ab3Xy9KlmN2Q"))
                .andExpect(jsonPath("$.clickCount").value(42))
                .andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void updatesShortUrl() throws Exception {
        Instant now = Instant.parse("2026-12-18T12:00:00Z");
        UpdateShortUrlRequest request = new UpdateShortUrlRequest("https://new.example.com", false, null, null);
        UrlDetailsResponse details = new UrlDetailsResponse(
                "Ab3Xy9KlmN2Q",
                "http://localhost:8080/Ab3Xy9KlmN2Q",
                "https://new.example.com",
                false,
                5L,
                null,
                now,
                now,
                null,
                null,
                null,
                null,
                null
        );
        when(shortUrlService.updateShortUrl("Ab3Xy9KlmN2Q", request, null)).thenReturn(details);

        mockMvc.perform(patch("/api/v1/urls/Ab3Xy9KlmN2Q")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"url\":\"https://new.example.com\",\"active\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.originalUrl").value("https://new.example.com"))
                .andExpect(jsonPath("$.active").value(false));
    }

    @Test
    void deactivatesShortUrl() throws Exception {
        mockMvc.perform(delete("/api/v1/urls/Ab3Xy9KlmN2Q"))
                .andExpect(status().isNoContent());

        verify(shortUrlService).deactivateShortUrl("Ab3Xy9KlmN2Q", null);
    }

    @Test
    void rejectsInvalidUrl() throws Exception {
        mockMvc.perform(post("/api/v1/urls")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"url\":\"ftp://example.com\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsMissingUrl() throws Exception {
        mockMvc.perform(post("/api/v1/urls")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());
    }
}
