import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Header } from '../components/Header.tsx';
import { AutonomousStudio } from '../components/AutonomousStudio.tsx';
import { DEFAULT_PALETTES, type CarouselData, type SavedPostRecord } from '../types.ts';
import { DEFAULT_STARTER_DECK } from '../lib/presets.ts';

vi.mock('../components/studio/video/VideoStudioWorkspace.tsx', () => ({
  VideoStudioWorkspace: ({
    initialProjectId,
    theme,
  }: {
    initialProjectId?: string | null;
    theme?: { id?: string };
  }) => (
    <div
      data-testid="mock-video-studio-workspace"
      data-initial-project-id={initialProjectId || ''}
      data-theme-id={theme?.id || ''}
    >
      Mock Film Studio Workspace ({initialProjectId || 'default'})
    </div>
  ),
}));

vi.mock('../components/studio/ViewportCanvas.tsx', () => ({
  ViewportCanvas: () => <div data-testid="mock-viewport-canvas">Mock Viewport Canvas</div>,
}));

vi.mock('../components/studio/motion/MotionReelViewport.tsx', () => ({
  MotionReelViewport: () => <div data-testid="mock-motion-reel-stage">Mock Quick Reel Stage</div>,
}));

function makeReelDeck(): CarouselData {
  return {
    ...DEFAULT_STARTER_DECK,
    postFormat: 'reel',
  };
}

describe('Create -> Reel -> Film Studio sub-mode navigation & full-bleed swap', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('Header exposes only Create and Publish phases and hides deck-only controls during Film Studio sub-mode while keeping Theme and Vault', () => {
    const onPhaseChange = vi.fn();
    const { rerender } = render(
      <Header
        currentPalette={DEFAULT_PALETTES.teal}
        onOpenThemeCustomizer={vi.fn()}
        onOpenContactSheet={vi.fn()}
        onOpenSavedPostsDrawer={vi.fn()}
        savedPostsCount={12}
        canUndo={true}
        canRedo={false}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        lastSavedTime="11:20"
        onResetDraft={vi.fn()}
        deckStatus="draft"
        onSaveToVault={vi.fn()}
        activePhase="studio"
        isFilmStudioActive={false}
        onPhaseChange={onPhaseChange}
      />
    );

    expect(screen.getByTestId('header-phase-create')).toBeInTheDocument();
    expect(screen.getByTestId('header-phase-publish')).toBeInTheDocument();
    expect(screen.queryByTestId('header-phase-video')).not.toBeInTheDocument();

    // Standard Create mode shows deck controls + Theme + Vault
    expect(screen.getByTestId('header-undo-btn')).toBeInTheDocument();
    expect(screen.getByTestId('header-redo-btn')).toBeInTheDocument();
    expect(screen.getByText('All Slides')).toBeInTheDocument();
    expect(screen.getByText('Save Draft')).toBeInTheDocument();
    expect(screen.getByLabelText('Open Saved Posts Vault')).toBeInTheDocument();
    expect(screen.getByTitle('Change Theme & Visual Options')).toBeInTheDocument();

    // Film Studio sub-mode hides deck-only controls while preserving Theme + Vault
    rerender(
      <Header
        currentPalette={DEFAULT_PALETTES.teal}
        onOpenThemeCustomizer={vi.fn()}
        onOpenContactSheet={vi.fn()}
        onOpenSavedPostsDrawer={vi.fn()}
        savedPostsCount={12}
        canUndo={true}
        canRedo={false}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        lastSavedTime="11:20"
        onResetDraft={vi.fn()}
        deckStatus="draft"
        onSaveToVault={vi.fn()}
        activePhase="studio"
        isFilmStudioActive={true}
        onPhaseChange={onPhaseChange}
      />
    );

    expect(screen.queryByTestId('header-undo-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('header-redo-btn')).not.toBeInTheDocument();
    expect(screen.queryByText('All Slides')).not.toBeInTheDocument();
    expect(screen.queryByText('Save Draft')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Open Saved Posts Vault')).toBeInTheDocument();
    expect(screen.getByTitle('Change Theme & Visual Options')).toBeInTheDocument();

    // Workspace overflow menu also hides Reset Draft / Saved timestamp while keeping Theme + AI Engine
    fireEvent.click(screen.getByTestId('header-workspace-menu-btn'));
    expect(screen.queryByText('Reset Draft')).not.toBeInTheDocument();
    expect(screen.queryByText(/Saved 11:20/)).not.toBeInTheDocument();
  });

  it('defaults Create -> Reel to Quick Reel, swaps full-bleed to Film Studio, and exits cleanly when switching to Carousel or loading a Vault post', async () => {
    const Harness: React.FC = () => {
      const [carousel, setCarousel] = useState<CarouselData>(makeReelDeck);
      const [reelEngineMode, setReelEngineMode] = useState<'quick' | 'film-studio'>('quick');
      const [activeFilmProjectId, setActiveFilmProjectId] = useState<string | null>(null);

      const handleLoadVaultPost = (record: SavedPostRecord) => {
        setReelEngineMode('quick');
        setCarousel(record.deck);
      };

      return (
        <div>
          <button
            type="button"
            data-testid="simulate-vault-load"
            onClick={() =>
              handleLoadVaultPost({
                id: 'vault-post-1',
                title: 'Vault Post',
                category: 'DISTRIBUTED SYSTEMS',
                creatorHandle: '@marrok',
                slideCount: DEFAULT_STARTER_DECK.slides.length,
                qaPassed: true,
                postStatus: 'validated',
                createdAt: '2026-11-28T00:00:00.000Z',
                updatedAt: '2026-11-28T00:00:00.000Z',
                deck: { ...DEFAULT_STARTER_DECK, id: 'vault-post-1', postFormat: 'carousel' },
              })
            }
          >
            Load Vault Post
          </button>
          <AutonomousStudio
            carousel={carousel}
            theme={DEFAULT_PALETTES.teal}
            onUpdateCarousel={setCarousel}
            onSelectTheme={vi.fn()}
            onOpenThemeCustomizer={vi.fn()}
            onShowToast={vi.fn()}
            reelEngineMode={reelEngineMode}
            onReelEngineModeChange={setReelEngineMode}
            activeFilmProjectId={activeFilmProjectId}
            onOpenInFilmStudio={(projectId) => {
              setActiveFilmProjectId(projectId);
              setReelEngineMode('film-studio');
            }}
          />
        </div>
      );
    };

    render(<Harness />);

    // Defaults to Quick Reel inside Create -> Reel
    expect(screen.getByTestId('reel-engine-strip')).toBeInTheDocument();
    expect(screen.getByTestId('reel-engine-quick')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('reel-engine-film-studio')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('mock-motion-reel-stage')).toBeInTheDocument();
    expect(screen.queryByTestId('mock-video-studio-workspace')).not.toBeInTheDocument();

    // Toggle into Film Studio sub-mode -> slim top strip + full-bleed VideoStudioWorkspace
    fireEvent.click(screen.getByTestId('reel-engine-film-studio'));
    const filmWorkspace = await screen.findByTestId('mock-video-studio-workspace');
    expect(filmWorkspace).toBeInTheDocument();
    expect(screen.getByTestId('film-studio-command-strip')).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Describe a topic/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId('mock-motion-reel-stage')).not.toBeInTheDocument();

    // Switching format away from Reel (to Carousel) exits Film Studio automatically
    fireEvent.click(screen.getByTestId('format-toggle-carousel'));
    expect(screen.queryByTestId('mock-video-studio-workspace')).not.toBeInTheDocument();
    expect(screen.queryByTestId('reel-engine-strip')).not.toBeInTheDocument();
    expect(screen.getByTestId('mock-viewport-canvas')).toBeInTheDocument();

    // Re-enter Reel -> Film Studio, then simulate loading a Vault post -> auto-exits Film Studio
    fireEvent.click(screen.getByTestId('format-toggle-reel'));
    expect(screen.getByTestId('reel-engine-quick')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('reel-engine-film-studio'));
    expect(await screen.findByTestId('mock-video-studio-workspace')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('simulate-vault-load'));
    expect(screen.queryByTestId('mock-video-studio-workspace')).not.toBeInTheDocument();
    expect(screen.getByTestId('mock-viewport-canvas')).toBeInTheDocument();
  });

  it('Open in Film Studio inside MotionReelInspector promotes the reel and swaps into Film Studio with initialProjectId', async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/api/video-studio/capabilities')) {
        return Promise.resolve(
          new Response(JSON.stringify({ ok: true, serverAvailable: true, ffmpegAvailable: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        );
      }
      if (url.includes('/api/video-studio/projects/from-reel')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ ok: true, project: { config: { id: 'reel-promoted-42' } } }),
            {
              status: 201,
              headers: { 'Content-Type': 'application/json' },
            }
          )
        );
      }
      return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const Harness: React.FC = () => {
      const [carousel, setCarousel] = useState<CarouselData>(makeReelDeck);
      const [reelEngineMode, setReelEngineMode] = useState<'quick' | 'film-studio'>('quick');
      const [activeFilmProjectId, setActiveFilmProjectId] = useState<string | null>(null);

      return (
        <AutonomousStudio
          carousel={carousel}
          theme={DEFAULT_PALETTES.amber}
          onUpdateCarousel={setCarousel}
          onSelectTheme={vi.fn()}
          onOpenThemeCustomizer={vi.fn()}
          onShowToast={vi.fn()}
          reelEngineMode={reelEngineMode}
          onReelEngineModeChange={setReelEngineMode}
          activeFilmProjectId={activeFilmProjectId}
          onOpenInFilmStudio={(projectId) => {
            setActiveFilmProjectId(projectId);
            setReelEngineMode('film-studio');
          }}
        />
      );
    };

    render(<Harness />);

    const promoteBtn = await screen.findByTestId('reel-promote-to-film-studio-btn');
    fireEvent.click(promoteBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/video-studio/projects/from-reel',
        expect.objectContaining({ method: 'POST' })
      );
    });

    const filmWorkspace = await screen.findByTestId('mock-video-studio-workspace');
    expect(filmWorkspace).toHaveAttribute('data-initial-project-id', 'reel-promoted-42');
    expect(filmWorkspace).toHaveAttribute('data-theme-id', 'amber');
    expect(screen.getByTestId('reel-engine-film-studio')).toHaveAttribute('aria-pressed', 'true');
  });
});
