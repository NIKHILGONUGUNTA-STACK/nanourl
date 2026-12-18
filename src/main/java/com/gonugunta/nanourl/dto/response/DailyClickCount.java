package com.gonugunta.nanourl.dto.response;

public record DailyClickCount(
        String date,
        long clicks
) {
}
