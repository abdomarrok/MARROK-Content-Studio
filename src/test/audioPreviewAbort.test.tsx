import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PublishingHubWorkspace } from '../components/studio/PublishingHubWorkspace.tsx';
import { DEFAULT_STARTER_DECK } from '../lib/presets.ts';
import { DEFAULT_PALETTES } from '../types.ts';

describe('Audio preview play/pause interruption resilience', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('handles play() interrupted by pause() without unhandled rejection or spurious error toast, and still reports real playback errors', async () => {
    const unhandledErrors: unknown[] = [];
    const onUnhandled = (reason: unknown) => {
      unhandledErrors.push(reason);
    };
    process.on('unhandledRejection', onUnhandled);

    const onShowToast = vi.fn();

    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/api/publish/status')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              ok: true,
              cloudinaryConfigured: true,
              bufferApiConfigured: true,
              zernioApiConfigured: true,
              channels: [],
              autoCleanedPostIds: [],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      if (url.includes('/api/publish/tiktok-music')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              tracks: [
                {
                  musicSoundId: 'track-1',
                  name: 'Synth Pulse',
                  artist: 'MARROK',
                  previewUrl: 'https://cdn.example.com/preview-1.mp3',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      }
      return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    let rejectPendingPlay: ((reason?: unknown) => void) | null = null;
    let playCallCount = 0;

    class MockAudio {
      src: string;
      volume = 1;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;

      constructor(src: string) {
        this.src = src;
      }

      play = vi.fn(() => {
        playCallCount += 1;
        if (playCallCount === 1) {
          return new Promise<void>((_resolve, reject) => {
            rejectPendingPlay = reject;
          });
        }
        return Promise.reject(new DOMException('Playback blocked by browser.', 'NotAllowedError'));
      });

      pause = vi.fn(() => {
        if (rejectPendingPlay) {
          const reject = rejectPendingPlay;
          rejectPendingPlay = null;
          reject(
            new DOMException(
              'The play() request was interrupted by a call to pause(). https://goo.gl/LdLk22',
              'AbortError'
            )
          );
        }
      });
    }

    vi.stubGlobal('Audio', MockAudio);

    try {
      render(
        <PublishingHubWorkspace
          initialTab="single"
          carousel={DEFAULT_STARTER_DECK}
          theme={DEFAULT_PALETTES.teal}
          savedPosts={[]}
          storageEngine="local-disk"
          onBackToStudio={vi.fn()}
          onSelectPostIntoStudio={vi.fn()}
          onRefreshVault={vi.fn()}
          onShowToast={onShowToast}
          onExportVaultJson={vi.fn()}
          onImportVaultJson={vi.fn()}
        />
      );

      // Wait for TikTok track preview button to render
      const previewBtn = await screen.findByRole('button', { name: /Preview/i });

      // Start playback, then immediately pause while play() is still pending
      fireEvent.click(previewBtn);
      const stopBtn = await screen.findByRole('button', { name: /Stop/i });
      fireEvent.click(stopBtn);

      await new Promise((r) => setTimeout(r, 20));
      expect(unhandledErrors).toHaveLength(0);
      expect(onShowToast).not.toHaveBeenCalledWith('Could not play audio preview');

      // Second play attempt fails with a real NotAllowedError -> surfaces toast & resets button
      const previewBtnAgain = await screen.findByRole('button', { name: /Preview/i });
      fireEvent.click(previewBtnAgain);

      await waitFor(() => {
        expect(onShowToast).toHaveBeenCalledWith('Could not play audio preview');
      });
      expect(await screen.findByRole('button', { name: /Preview/i })).toBeInTheDocument();
      expect(unhandledErrors).toHaveLength(0);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });
});
