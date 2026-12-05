/**
 * Zero-dependency Standardized Gamepad (Steam Deck / Xbox / DualSense / TapTap Controller)
 * Input Polling, Radial Deadzone Shaping & Dual-Rumble Haptics helper.
 *
 * Uses the W3C Standard Gamepad Mapping:
 * - Axes: [0]=LX, [1]=LY, [2]=RX, [3]=RY
 * - Buttons: 0=A/Cross, 1=B/Circle, 2=X/Square, 3=Y/Triangle,
 *            4=LB/L1, 5=RB/R1, 6=LT/L2, 7=RT/R2, 8=Back, 9=Start,
 *            12=DUp, 13=DDown, 14=DLeft, 15=DRight
 */

export interface GamepadSnapshot {
    connected: boolean;
    id: string;
    lx: number;
    ly: number;
    rx: number;
    ry: number;
    lt: number;
    rt: number;
    a: boolean;
    b: boolean;
    x: boolean;
    y: boolean;
    lb: boolean;
    rb: boolean;
    start: boolean;
    dUp: boolean;
    aJust: boolean;
    bJust: boolean;
    xJust: boolean;
    yJust: boolean;
    lbJust: boolean;
    rbJust: boolean;
    ltJust: boolean;
    rtJust: boolean;
    startJust: boolean;
    dUpJust: boolean;
}

const EMPTY_SNAPSHOT: GamepadSnapshot = {
    connected: false,
    id: '',
    lx: 0,
    ly: 0,
    rx: 0,
    ry: 0,
    lt: 0,
    rt: 0,
    a: false,
    b: false,
    x: false,
    y: false,
    lb: false,
    rb: false,
    start: false,
    dUp: false,
    aJust: false,
    bJust: false,
    xJust: false,
    yJust: false,
    lbJust: false,
    rbJust: false,
    ltJust: false,
    rtJust: false,
    startJust: false,
    dUpJust: false,
};

/** Apply circular deadzone + smooth quadratic sensitivity curve so aiming feels crisp on Steam Deck & Xbox pads. */
export function shapeStickAxes(rawX: number, rawY: number, deadzone = 0.16): { x: number; y: number } {
    const mag = Math.hypot(rawX, rawY);
    if (mag <= deadzone) return { x: 0, y: 0 };
    const norm = Math.min(1, (mag - deadzone) / (1 - deadzone));
    const curved = norm * (0.45 + 0.55 * norm);
    return {
        x: (rawX / mag) * curved,
        y: (rawY / mag) * curved,
    };
}

export class GamepadPoller {
    public connected = false;
    public activePadId = '';
    private _prevButtons: boolean[] = [];
    private _lastActiveIndex = -1;

    /** Poll browser gamepad array (or optional mock pad for deterministic Node unit tests). */
    public poll(mockPad?: {
        id?: string;
        axes?: readonly number[];
        buttons?: readonly { pressed: boolean; value?: number }[];
    } | null): GamepadSnapshot {
        let pad: {
            id?: string;
            axes?: readonly number[];
            buttons?: readonly { pressed: boolean; value?: number }[];
            index?: number;
        } | null = mockPad ?? null;

        if (pad === null && mockPad === undefined && typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
            try {
                const pads = navigator.getGamepads();
                for (let i = 0; i < pads.length; i++) {
                    const p = pads[i];
                    if (p && p.connected) {
                        pad = p;
                        this._lastActiveIndex = i;
                        break;
                    }
                }
            } catch {
                pad = null;
            }
        }

        if (!pad) {
            this.connected = false;
            this.activePadId = '';
            this._prevButtons.length = 0;
            return EMPTY_SNAPSHOT;
        }

        this.connected = true;
        this.activePadId = pad.id || 'Controller';
        const axes = pad.axes ?? [];
        const btns = pad.buttons ?? [];
        const l = shapeStickAxes(axes[0] ?? 0, axes[1] ?? 0, 0.16);
        const r = shapeStickAxes(axes[2] ?? 0, axes[3] ?? 0, 0.16);

        const isDown = (idx: number): boolean => {
            const b = btns[idx];
            if (!b) return false;
            return Boolean(b.pressed || (typeof b.value === 'number' && b.value > 0.35));
        };
        const trigVal = (idx: number): number => {
            const b = btns[idx];
            if (!b) return 0;
            if (typeof b.value === 'number') return b.value;
            return b.pressed ? 1 : 0;
        };

        const cur: boolean[] = [
            isDown(0),
            isDown(1),
            isDown(2),
            isDown(3),
            isDown(4),
            isDown(5),
            isDown(6),
            isDown(7),
            isDown(9),
            isDown(12),
        ];
        const just = (slot: number): boolean => cur[slot] && !this._prevButtons[slot];
        const snap: GamepadSnapshot = {
            connected: true,
            id: this.activePadId,
            lx: l.x,
            ly: l.y,
            rx: r.x,
            ry: r.y,
            lt: trigVal(6),
            rt: trigVal(7),
            a: cur[0],
            b: cur[1],
            x: cur[2],
            y: cur[3],
            lb: cur[4],
            rb: cur[5],
            start: cur[8],
            dUp: cur[9],
            aJust: just(0),
            bJust: just(1),
            xJust: just(2),
            yJust: just(3),
            lbJust: just(4),
            rbJust: just(5),
            ltJust: just(6),
            rtJust: just(7),
            startJust: just(8),
            dUpJust: just(9),
        };
        this._prevButtons = cur;
        return snap;
    }

    /** Trigger subtle hardware dual-rumble haptic pulse when controller supports vibrationActuator. */
    public rumble(durationMs: number, weakMag = 0.25, strongMag = 0.45): void {
        if (!this.connected || this._lastActiveIndex < 0) return;
        if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
        try {
            const pad = navigator.getGamepads()[this._lastActiveIndex] as
                | (Gamepad & {
                      vibrationActuator?: {
                          playEffect?: (
                              type: string,
                              params: { duration: number; strongMagnitude: number; weakMagnitude: number }
                          ) => Promise<void>;
                      };
                  })
                | null;
            pad?.vibrationActuator?.playEffect?.('dual-rumble', {
                duration: Math.max(15, Math.min(400, durationMs)),
                strongMagnitude: Math.max(0, Math.min(1, strongMag)),
                weakMagnitude: Math.max(0, Math.min(1, weakMag)),
            });
        } catch {
            // Silently ignore unsupported browser haptic implementations
        }
    }
}
