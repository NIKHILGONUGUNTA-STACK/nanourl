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

import jakarta.servlet.Filter;
import org.springframework.test.web.servlet.MvcResult;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest
class Phase2IntegrationTest {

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
    void registersLogsInCreatesCampaignAndEnforcesLinkOwnership() throws Exception {
        // 1. Unauthenticated access to protected endpoints returns 401
        mockMvc.perform(get("/api/v1/urls"))
                .andExpect(status().isUnauthorized());

        // 2. Register user A
        MvcResult registerResult = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "alice@example.com",
                                  "password": "StrongPassword123!",
                                  "workspaceName": "Alice Studio"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("alice@example.com"))
                .andExpect(jsonPath("$.defaultWorkspaceName").value("Alice Studio"))
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andReturn();

        JsonNode aliceAuth = objectMapper.readTree(registerResult.getResponse().getContentAsString());
        String aliceToken = aliceAuth.get("accessToken").asText();

        // 3. Login user A
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "alice@example.com",
                                  "password": "StrongPassword123!"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty());

        // 4. Create a campaign
        MvcResult campaignResult = mockMvc.perform(post("/api/v1/campaigns")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Spring Launch",
                                  "source": "youtube",
                                  "medium": "video"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Spring Launch"))
                .andReturn();

        long campaignId = objectMapper.readTree(campaignResult.getResponse().getContentAsString())
                .get("id").asLong();

        // 5. Create an owned short URL in folder + campaign
        MvcResult urlResult = mockMvc.perform(post("/api/v1/urls")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "url": "https://example.com/product",
                                  "title": "Product Page",
                                  "folder": "launches",
                                  "campaignId": %d
                                }
                                """.formatted(campaignId)))
                .andExpect(status().isCreated())
                .andReturn();

        String shortCode = objectMapper.readTree(urlResult.getResponse().getContentAsString())
                .get("shortCode").asText();

        // 6. List user's URLs filtered by folder & campaignId
        mockMvc.perform(get("/api/v1/urls")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + aliceToken)
                        .param("folder", "launches")
                        .param("campaignId", String.valueOf(campaignId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].shortCode").value(shortCode))
                .andExpect(jsonPath("$[0].title").value("Product Page"))
                .andExpect(jsonPath("$[0].folder").value("launches"));

        // 7. Register user B and verify they cannot access/modify/delete Alice's link
        MvcResult bobRegister = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "bob@example.com",
                                  "password": "AnotherPassword123!"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();

        String bobToken = objectMapper.readTree(bobRegister.getResponse().getContentAsString())
                .get("accessToken").asText();

        mockMvc.perform(get("/api/v1/urls/" + shortCode)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bobToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/urls/" + shortCode)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Hijacked\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/v1/urls/" + shortCode)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bobToken))
                .andExpect(status().isForbidden());
    }
}
