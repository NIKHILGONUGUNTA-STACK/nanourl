package com.gonugunta.nanourl.exception;

import com.gonugunta.nanourl.controller.RedirectController;
import com.gonugunta.nanourl.controller.ShortUrlController;
import com.gonugunta.nanourl.security.JwtService;
import com.gonugunta.nanourl.security.RateLimitService;
import com.gonugunta.nanourl.service.ApiKeyService;
import com.gonugunta.nanourl.service.ShortUrlService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import org.springframework.test.web.servlet.MockMvc;
import org.springframework.context.annotation.Import;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;

@WebMvcTest({RedirectController.class, ShortUrlController.class})
@Import(GlobalExceptionHandler.class)
class GlobalExceptionHandlerTest {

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
    void returnsNotFoundForUnknownShortCode() throws Exception {
        when(shortUrlService.resolveShortUrl(eq("missingCode"), any(), any(), any(), any(), any()))
                .thenThrow(new ShortUrlNotFoundException());

        mockMvc.perform(get("/missingCode"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("NOT_FOUND"))
                .andExpect(jsonPath("$.message").value("Short URL not found"));
    }

    @Test
    void returnsGoneForExpiredShortCode() throws Exception {
        when(shortUrlService.resolveShortUrl(eq("expiredCode"), any(), any(), any(), any(), any()))
                .thenThrow(new ShortUrlExpiredException());

        mockMvc.perform(get("/expiredCode"))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.status").value(410))
                .andExpect(jsonPath("$.error").value("GONE"))
                .andExpect(jsonPath("$.message").value("Short URL has expired"));
    }

    @Test
    void returnsGoneForInactiveShortCodeWithoutExposingImplementationDetails() throws Exception {
        when(shortUrlService.resolveShortUrl(eq("inactiveCode"), any(), any(), any(), any(), any()))
                .thenThrow(new ShortUrlInactiveException());

        mockMvc.perform(get("/inactiveCode"))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.status").value(410))
                .andExpect(jsonPath("$.error").value("GONE"))
                .andExpect(jsonPath("$.message").value("Short URL is no longer active"))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("ShortUrlInactiveException"))))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("com.gonugunta"))));
    }

    @Test
    void returnsBadRequestForValidationFailure() throws Exception {
        mockMvc.perform(post("/api/v1/urls")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"url\":\"ftp://example.com\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("BAD_REQUEST"))
                .andExpect(jsonPath("$.message").value("Request validation failed"));
    }

    @Test
    void returnsBadRequestForMalformedJson() throws Exception {
        mockMvc.perform(post("/api/v1/urls")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"url\":"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Malformed request body"));
    }

    @Test
    void returnsGenericErrorForUnexpectedException() throws Exception {
        when(shortUrlService.resolveShortUrl(eq("brokenCode"), any(), any(), any(), any(), any()))
                .thenThrow(new IllegalStateException("database password leaked"));

        mockMvc.perform(get("/brokenCode"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.error").value("INTERNAL_SERVER_ERROR"))
                .andExpect(jsonPath("$.message").value("An unexpected error occurred"))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("database password leaked"))));
    }
}
