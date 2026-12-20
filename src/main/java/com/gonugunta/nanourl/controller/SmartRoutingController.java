package com.gonugunta.nanourl.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.gonugunta.nanourl.dto.request.CreateRoutingRuleRequest;
import com.gonugunta.nanourl.dto.response.RoutingRuleResponse;
import com.gonugunta.nanourl.security.AuthenticatedUser;
import com.gonugunta.nanourl.service.SmartRoutingService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/urls/{shortCode}/routes")
public class SmartRoutingController {

    private final SmartRoutingService smartRoutingService;

    public SmartRoutingController(SmartRoutingService smartRoutingService) {
        this.smartRoutingService = smartRoutingService;
    }

    @GetMapping
    public ResponseEntity<List<RoutingRuleResponse>> listRules(
            @PathVariable String shortCode,
            @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return ResponseEntity.ok(smartRoutingService.listRules(shortCode, user.userId()));
    }

    @PostMapping
    public ResponseEntity<RoutingRuleResponse> createRule(
            @PathVariable String shortCode,
            @Valid @RequestBody CreateRoutingRuleRequest request,
            @AuthenticationPrincipal AuthenticatedUser user
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(smartRoutingService.createRule(shortCode, request, user.userId()));
    }

    @DeleteMapping("/{ruleId}")
    public ResponseEntity<Void> deleteRule(
            @PathVariable String shortCode,
            @PathVariable Long ruleId,
            @AuthenticationPrincipal AuthenticatedUser user
    ) {
        smartRoutingService.deleteRule(shortCode, ruleId, user.userId());
        return ResponseEntity.noContent().build();
    }
}
