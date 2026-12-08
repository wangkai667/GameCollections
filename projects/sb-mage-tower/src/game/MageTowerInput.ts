/**
 * Unified Touch-Safe Pointer, Keyboard & Android Back-Button Input Controller for 《星穹魔塔 / Arcane Spire》.
 *
 * P0 FIX: Eliminates the mobile Android/iOS WebView double-trigger bug (where `touchstart` + synthetic
 * `mousedown` fire 300ms apart on a single tap) via `PointerEvent` unification + 450ms touch-dedupe guard!
 */

import { MageTowerViewport } from './MageTowerViewport';

export interface MtInputHandlers {
    onPointerDown: (vx: number, vy: number, rawX: number, rawY: number) => void;
    onPointerMove: (vx: number, vy: number) => void;
    onPointerUp: () => void;
    onKeyDown: (code: string, preventDefault: () => void) => void;
    onHardwareBack: () => void;
}

export class MageTowerInput {
    private readonly _vp: MageTowerViewport;
    private readonly _handlers: MtInputHandlers;
    private _lastTouchMs = 0;
    private _activePointerId: number | null = null;
    private _bound = false;

    private _onPointerDown!: (e: PointerEvent) => void;
    private _onPointerMove!: (e: PointerEvent) => void;
    private _onPointerUp!: (e: PointerEvent) => void;
    private _onMouseDown!: (e: MouseEvent) => void;
    private _onMouseMove!: (e: MouseEvent) => void;
    private _onMouseUp!: () => void;
    private _onTouchStart!: (e: TouchEvent) => void;
    private _onTouchMove!: (e: TouchEvent) => void;
    private _onTouchEnd!: () => void;
    private _onKeyDown!: (e: KeyboardEvent) => void;
    private _onBackButton!: (e: Event) => void;

    constructor(vp: MageTowerViewport, handlers: MtInputHandlers) {
        this._vp = vp;
        this._handlers = handlers;
        this._bind();
    }

    private _bind(): void {
        if (this._bound || typeof window === 'undefined') return;
        this._bound = true;

        const usePointer = typeof window.PointerEvent !== 'undefined';

        if (usePointer) {
            this._onPointerDown = (e: PointerEvent) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                if (this._activePointerId !== null && this._activePointerId !== e.pointerId) return;
                this._activePointerId = e.pointerId;
                const pt = this._vp.stageToVirtual(e.clientX, e.clientY);
                this._handlers.onPointerMove(pt.x, pt.y);
                this._handlers.onPointerDown(pt.x, pt.y, e.clientX, e.clientY);
            };
            this._onPointerMove = (e: PointerEvent) => {
                if (e.pointerType === 'mouse' || this._activePointerId === e.pointerId) {
                    const pt = this._vp.stageToVirtual(e.clientX, e.clientY);
                    this._handlers.onPointerMove(pt.x, pt.y);
                }
            };
            this._onPointerUp = (e: PointerEvent) => {
                if (this._activePointerId === null || this._activePointerId === e.pointerId) {
                    this._activePointerId = null;
                    this._handlers.onPointerUp();
                }
            };
            window.addEventListener('pointerdown', this._onPointerDown);
            window.addEventListener('pointermove', this._onPointerMove);
            window.addEventListener('pointerup', this._onPointerUp);
            window.addEventListener('pointercancel', this._onPointerUp);
        } else {
            // WeChat MiniGame / legacy WebView fallback with strict 450ms synthetic-mouse suppression!
            this._onTouchStart = (e: TouchEvent) => {
                if (e.touches.length === 0) return;
                this._lastTouchMs = Date.now();
                const t = e.touches[0];
                const pt = this._vp.stageToVirtual(t.clientX, t.clientY);
                this._handlers.onPointerMove(pt.x, pt.y);
                this._handlers.onPointerDown(pt.x, pt.y, t.clientX, t.clientY);
            };
            this._onTouchMove = (e: TouchEvent) => {
                if (e.touches.length === 0) return;
                const t = e.touches[0];
                const pt = this._vp.stageToVirtual(t.clientX, t.clientY);
                this._handlers.onPointerMove(pt.x, pt.y);
            };
            this._onTouchEnd = () => {
                this._lastTouchMs = Date.now();
                this._handlers.onPointerUp();
            };
            this._onMouseDown = (e: MouseEvent) => {
                if (e.button !== 0 || Date.now() - this._lastTouchMs < 450) return;
                const pt = this._vp.stageToVirtual(e.clientX, e.clientY);
                this._handlers.onPointerMove(pt.x, pt.y);
                this._handlers.onPointerDown(pt.x, pt.y, e.clientX, e.clientY);
            };
            this._onMouseMove = (e: MouseEvent) => {
                if (Date.now() - this._lastTouchMs < 450) return;
                const pt = this._vp.stageToVirtual(e.clientX, e.clientY);
                this._handlers.onPointerMove(pt.x, pt.y);
            };
            this._onMouseUp = () => {
                if (Date.now() - this._lastTouchMs < 450) return;
                this._handlers.onPointerUp();
            };
            window.addEventListener('touchstart', this._onTouchStart, { passive: true });
            window.addEventListener('touchmove', this._onTouchMove, { passive: true });
            window.addEventListener('touchend', this._onTouchEnd, { passive: true });
            window.addEventListener('touchcancel', this._onTouchEnd, { passive: true });
            window.addEventListener('mousedown', this._onMouseDown);
            window.addEventListener('mousemove', this._onMouseMove);
            window.addEventListener('mouseup', this._onMouseUp);
        }

        this._onKeyDown = (e: KeyboardEvent) => {
            this._handlers.onKeyDown(e.code, () => e.preventDefault());
        };
        window.addEventListener('keydown', this._onKeyDown);

        // Capacitor / Android hardware back button handling
        this._onBackButton = (e: Event) => {
            e.preventDefault();
            this._handlers.onHardwareBack();
        };
        if (typeof document !== 'undefined') {
            document.addEventListener('backbutton', this._onBackButton);
        }
    }

    public dispose(): void {
        if (!this._bound || typeof window === 'undefined') return;
        this._bound = false;
        if (typeof window.PointerEvent !== 'undefined') {
            window.removeEventListener('pointerdown', this._onPointerDown);
            window.removeEventListener('pointermove', this._onPointerMove);
            window.removeEventListener('pointerup', this._onPointerUp);
            window.removeEventListener('pointercancel', this._onPointerUp);
        } else {
            window.removeEventListener('touchstart', this._onTouchStart);
            window.removeEventListener('touchmove', this._onTouchMove);
            window.removeEventListener('touchend', this._onTouchEnd);
            window.removeEventListener('touchcancel', this._onTouchEnd);
            window.removeEventListener('mousedown', this._onMouseDown);
            window.removeEventListener('mousemove', this._onMouseMove);
            window.removeEventListener('mouseup', this._onMouseUp);
        }
        window.removeEventListener('keydown', this._onKeyDown);
        if (typeof document !== 'undefined') {
            document.removeEventListener('backbutton', this._onBackButton);
        }
    }
}
