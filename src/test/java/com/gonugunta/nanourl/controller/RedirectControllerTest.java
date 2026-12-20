package com.gonugunta.nanourl.controller;

import org.junit.jupiter.api.Test;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.gonugunta.nanourl.security.JwtService;
import com.gonugunta.nanourl.security.RateLimitService;
import com.gonugunta.nanourl.service.ApiKeyService;
import com.gonugunta.nanourl.service.ShortUrlService;

@WebMvcTest(RedirectController.class)
class RedirectControllerTest {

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
    void shouldRedirectToOriginalUrl() throws Exception {

        String shortCode = "abc123XYZ";
        String originalUrl = "https://www.google.com";

        when(shortUrlService.resolveShortUrl(eq(shortCode), any(), any(), any(), any(), any()))
                .thenReturn(originalUrl);

        mockMvc.perform(get("/" + shortCode))
                .andExpect(status().isFound())
                .andExpect(header().string("Location", originalUrl));
    }
}