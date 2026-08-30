package com.gonugunta.nanourl.controller;

import org.junit.jupiter.api.Test;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.gonugunta.nanourl.dto.request.CreateShortUrlRequest;
import com.gonugunta.nanourl.dto.response.UrlResponse;
import com.gonugunta.nanourl.service.ShortUrlService;

@WebMvcTest(ShortUrlController.class)
class ShortUrlControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ShortUrlService shortUrlService;

    @Test
    void createsShortUrl() throws Exception {
        UrlResponse response = new UrlResponse("Ab3Xy9KlmN2Q", "http://localhost:8080/Ab3Xy9KlmN2Q");
        when(shortUrlService.createShortUrl(new CreateShortUrlRequest("https://example.com"))).thenReturn(response);

        mockMvc.perform(post("/api/v1/urls")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"url\":\"https://example.com\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.shortCode").value("Ab3Xy9KlmN2Q"))
                .andExpect(jsonPath("$.shortUrl").value("http://localhost:8080/Ab3Xy9KlmN2Q"));

        verify(shortUrlService).createShortUrl(new CreateShortUrlRequest("https://example.com"));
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
