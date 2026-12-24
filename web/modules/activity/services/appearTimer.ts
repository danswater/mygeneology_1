/**
 * Times how long a profile takes to appear (AD-20): from the tap on a link,
 * for a move inside the app, or from navigation start, for a page the
 * browser loaded itself, until the profile header shows with data.
 */
export type AppearTimer = {
  /** Notes a tap on a link to path, at a performance.now() time. */
  noteTap: (path: string, at: number) => void;
  /**
   * The load time of the profile now showing at path, or undefined when it
   * cannot be timed, such as after the Back button. Each tap and the page
   * load count once.
   */
  take: (path: string, now: number, loadedPath: string | undefined) => number | undefined;
};

export function createAppearTimer(): AppearTimer {
  let lastTap: { path: string; at: number } | undefined;
  let isLoadTaken = false;
  return {
    noteTap: (path, at) => {
      lastTap = { path, at };
    },
    take: (path, now, loadedPath) => {
      const tap = lastTap;
      const isFirst = !isLoadTaken;
      lastTap = undefined;
      isLoadTaken = true;
      if (tap?.path === path) {
        return now - tap.at;
      }
      // Navigation start is performance.now()'s zero.
      return isFirst && loadedPath === path ? now : undefined;
    },
  };
}

/** The one timer of this browser tab. */
export const appearTimer = createAppearTimer();
