package com.gonugunta.nanourl;

import static org.hamcrest.Matchers.hasSize;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gonugunta.nanourl.repository.ClickEventRepository;

import jakarta.servlet.Filter;

@SpringBootTest
class AnalyticsIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    @Qualifier("springSecurityFilterChain")
    private Filter springSecurityFilterChain;

    @Autowired
    private ClickEventRepository clickEventRepository;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders
                .webAppContextSetup(context)
                .addFilters(springSecurityFilterChain)
                .build();
    }

    @Test
    void recordsClickEventAsynchronouslyAndServesAnalytics() throws Exception {
        long initialEvents = clickEventRepository.count();

        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "analytics@example.com",
                                  "password": "StrongPassword123!"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();

        String token = objectMapper.readTree(reg.getResponse().getContentAsString())
                .get("accessToken").asText();

        MvcResult created = mockMvc.perform(post("/api/v1/urls")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "url": "https://example.com/analytics-target",
                                  "title": "Analytics Target"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();

        String shortCode = objectMapper.readTree(created.getResponse().getContentAsString())
                .get("shortCode").asText();

        // Trigger a redirect with Referer, User-Agent, and CF-IPCountry
        mockMvc.perform(get("/" + shortCode)
                        .header(HttpHeaders.REFERER, "https://www.youtube.com/watch?v=123")
                        .header(HttpHeaders.USER_AGENT, "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Safari/604.1")
                        .header("CF-IPCountry", "us"))
                .andExpect(status().isFound());

        // Wait briefly for @Async click event persistence
        for (int i = 0; i < 40 && clickEventRepository.count() <= initialEvents; i++) {
            Thread.sleep(50);
        }

        // Verify per-link analytics
        mockMvc.perform(get("/api/v1/urls/" + shortCode + "/analytics")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .param("days", "7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shortCode").value(shortCode))
                .andExpect(jsonPath("$.totalClicks").value(1))
                .andExpect(jsonPath("$.clicksOverTime", hasSize(7)))
                .andExpect(jsonPath("$.topReferrers[0].label").value("youtube.com"))
                .andExpect(jsonPath("$.deviceBreakdown[0].label").value("Mobile"))
                .andExpect(jsonPath("$.countryBreakdown[0].label").value("US"));

        // Verify workspace overview analytics
        mockMvc.perform(get("/api/v1/analytics/overview")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .param("days", "7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalClicks").value(1))
                .andExpect(jsonPath("$.totalLinks").value(1))
                .andExpect(jsonPath("$.activeLinks").value(1))
                .andExpect(jsonPath("$.topLinks[0].shortCode").value(shortCode));
    }
}
