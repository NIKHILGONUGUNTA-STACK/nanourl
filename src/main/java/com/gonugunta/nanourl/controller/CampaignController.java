package com.gonugunta.nanourl.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.gonugunta.nanourl.dto.request.CreateCampaignRequest;
import com.gonugunta.nanourl.dto.response.CampaignResponse;
import com.gonugunta.nanourl.security.AuthenticatedUser;
import com.gonugunta.nanourl.service.CampaignService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/campaigns")
public class CampaignController {

    private final CampaignService campaignService;

    public CampaignController(CampaignService campaignService) {
        this.campaignService = campaignService;
    }

    @GetMapping
    public ResponseEntity<List<CampaignResponse>> listCampaigns(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) Long workspaceId
    ) {
        return ResponseEntity.ok(campaignService.listCampaigns(user.userId(), workspaceId));
    }

    @PostMapping
    public ResponseEntity<CampaignResponse> createCampaign(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody CreateCampaignRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(campaignService.createCampaign(user.userId(), request));
    }
}
