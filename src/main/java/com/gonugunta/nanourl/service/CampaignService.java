package com.gonugunta.nanourl.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.gonugunta.nanourl.dto.request.CreateCampaignRequest;
import com.gonugunta.nanourl.dto.response.CampaignResponse;
import com.gonugunta.nanourl.entity.Campaign;
import com.gonugunta.nanourl.entity.Workspace;
import com.gonugunta.nanourl.exception.ConflictException;
import com.gonugunta.nanourl.repository.CampaignRepository;

@Service
public class CampaignService {

    private final CampaignRepository campaignRepository;
    private final WorkspaceService workspaceService;

    public CampaignService(CampaignRepository campaignRepository, WorkspaceService workspaceService) {
        this.campaignRepository = campaignRepository;
        this.workspaceService = workspaceService;
    }

    @Transactional(readOnly = true)
    public List<CampaignResponse> listCampaigns(Long userId, Long workspaceId) {
        Workspace workspace = workspaceService.resolveOwnedWorkspace(userId, workspaceId);
        return campaignRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspace.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CampaignResponse createCampaign(Long userId, CreateCampaignRequest request) {
        Workspace workspace = workspaceService.resolveOwnedWorkspace(userId, request.workspaceId());
        String trimmedName = request.name().trim();

        if (campaignRepository.existsByWorkspaceIdAndNameIgnoreCase(workspace.getId(), trimmedName)) {
            throw new ConflictException("A campaign with this name already exists in the workspace");
        }

        Campaign campaign = new Campaign();
        campaign.setWorkspace(workspace);
        campaign.setName(trimmedName);
        campaign.setSource(request.source());
        campaign.setMedium(request.medium());

        return toResponse(campaignRepository.saveAndFlush(campaign));
    }

    private CampaignResponse toResponse(Campaign campaign) {
        return new CampaignResponse(
                campaign.getId(),
                campaign.getWorkspace().getId(),
                campaign.getName(),
                campaign.getSource(),
                campaign.getMedium(),
                campaign.getCreatedAt()
        );
    }
}
