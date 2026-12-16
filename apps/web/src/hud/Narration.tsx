"use client";

/**
 * The narration line beside the dice (docs/phase17.md §4): the last thing
 * that happened, in one sentence, where the roll already is. `narrate`
 * (story.ts) writes it; this only draws it, with a flick when it changes.
 */

import type { Story } from "./story";

export function Narration({ story }: { story: Story | null }) {
  if (!story) return null;
  return (
    <div className="hud-story hud-panel" data-testid="narration" data-tone={story.tone} aria-live="polite">
      <span key={story.seq} className="hud-story-text">
        {story.text}
      </span>
    </div>
  );
}
