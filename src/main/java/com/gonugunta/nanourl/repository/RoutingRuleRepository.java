package com.gonugunta.nanourl.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.gonugunta.nanourl.entity.RoutingRule;

public interface RoutingRuleRepository extends JpaRepository<RoutingRule, Long> {

    List<RoutingRule> findByShortUrlIdOrderByPriorityAscIdAsc(Long shortUrlId);

    List<RoutingRule> findByShortUrlIdAndActiveTrueOrderByPriorityAscIdAsc(Long shortUrlId);

    Optional<RoutingRule> findByIdAndShortUrlId(Long id, Long shortUrlId);
}
