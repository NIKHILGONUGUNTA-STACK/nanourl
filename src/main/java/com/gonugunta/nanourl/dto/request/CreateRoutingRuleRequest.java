package com.gonugunta.nanourl.dto.request;

import org.hibernate.validator.constraints.URL;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateRoutingRuleRequest(
        @NotBlank(message = "Rule type is required")
        @Pattern(regexp = "DEVICE|COUNTRY|LANGUAGE", message = "Rule type must be DEVICE, COUNTRY, or LANGUAGE")
        String ruleType,

        @NotBlank(message = "Match value is required")
        @Size(max = 64, message = "Match value must not exceed 64 characters")
        String matchValue,

        @NotBlank(message = "Target URL is required")
        @Size(max = 2_048, message = "Target URL must not exceed 2048 characters")
        @URL(message = "Target URL must be valid")
        @Pattern(regexp = "https?://.+", message = "Target URL must use HTTP or HTTPS")
        String targetUrl,

        @Min(1)
        @Max(1000)
        Integer priority
) {
}
