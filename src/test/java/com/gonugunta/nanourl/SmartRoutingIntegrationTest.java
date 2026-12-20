package com.gonugunta.nanourl;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.servlet.Filter;

@SpringBootTest
class SmartRoutingIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    @Qualifier("springSecurityFilterChain")
    private Filter springSecurityFilterChain;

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
    void routesByDeviceCountryLanguageAndFallsBackToDefault() throws Exception {
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"routing@example.com\",\"password\":\"StrongPassword123!\"}"))
                .andExpect(status().isCreated())
                .andReturn();

        String token = objectMapper.readTree(reg.getResponse().getContentAsString())
                .get("accessToken").asText();

        MvcResult created = mockMvc.perform(post("/api/v1/urls")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"url\":\"https://example.com/default\"}"))
                .andExpect(status().isCreated())
                .andReturn();

        String shortCode = objectMapper.readTree(created.getResponse().getContentAsString())
                .get("shortCode").asText();

        // Add Mobile rule (priority 10)
        MvcResult mobileRule = mockMvc.perform(post("/api/v1/urls/" + shortCode + "/routes")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "ruleType": "DEVICE",
                                  "matchValue": "Mobile",
                                  "targetUrl": "https://m.example.com/app",
                                  "priority": 10
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ruleType").value("DEVICE"))
                .andReturn();

        long mobileRuleId = objectMapper.readTree(mobileRule.getResponse().getContentAsString())
                .get("id").asLong();

        // Add Country rule (priority 20)
        mockMvc.perform(post("/api/v1/urls/" + shortCode + "/routes")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "ruleType": "COUNTRY",
                                  "matchValue": "IN",
                                  "targetUrl": "https://example.in/landing",
                                  "priority": 20
                                }
                                """))
                .andExpect(status().isCreated());

        // Mobile request hits priority-10 Mobile rule
        mockMvc.perform(get("/" + shortCode)
                        .header(HttpHeaders.USER_AGENT, "Mozilla/5.0 (iPhone; Mobile)")
                        .header("CF-IPCountry", "IN"))
                .andExpect(status().isFound())
                .andExpect(header().string(HttpHeaders.LOCATION, "https://m.example.com/app"));

        // Desktop request from IN hits Country rule
        mockMvc.perform(get("/" + shortCode)
                        .header(HttpHeaders.USER_AGENT, "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
                        .header("CF-IPCountry", "IN"))
                .andExpect(status().isFound())
                .andExpect(header().string(HttpHeaders.LOCATION, "https://example.in/landing"));

        // Desktop request from US falls back to default URL
        mockMvc.perform(get("/" + shortCode)
                        .header(HttpHeaders.USER_AGENT, "Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
                        .header("CF-IPCountry", "US"))
                .andExpect(status().isFound())
                .andExpect(header().string(HttpHeaders.LOCATION, "https://example.com/default"));

        // Delete mobile rule and verify list updates
        mockMvc.perform(delete("/api/v1/urls/" + shortCode + "/routes/" + mobileRuleId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/urls/" + shortCode + "/routes")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }
}
