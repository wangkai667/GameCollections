/**
 * Privacy-Compliant Commercial Funnel Analytics & Diagnostics for 《星穹魔塔 / Arcane Spire》.
 * Strictly blocked from sending any third-party SDK event until `privacyConsentGranted === true`!
 */

export type MtTelemetryEventName =
    | 'app_launch'
    | 'privacy_accepted'
    | 'run_start'
    | 'run_resumed'
    | 'wave_clear'
    | 'boon_pick'
    | 'evolution_unlock'
    | 'boss_kill'
    | 'ad_offer'
    | 'ad_reward'
    | 'ad_fail'
    | 'run_end'
    | 'meta_upgrade'
    | 'rune_pull'
    | 'webgl_context_lost';

export interface MtTelemetryEntry {
    ts: number;
    event: MtTelemetryEventName;
    props: Record<string, string | number | boolean>;
}

export class MageTowerTelemetry {
    private _consentGranted = false;
    private readonly _ring: MtTelemetryEntry[] = [];
    private static readonly MAX_RING = 64;

    public setPrivacyConsent(granted: boolean): void {
        this._consentGranted = granted;
        if (granted) {
            try {
                const tap = (globalThis as { __TAPTAP_SDK__?: { initAfterPrivacyConsent?: () => void } }).__TAPTAP_SDK__;
                tap?.initAfterPrivacyConsent?.();
            } catch {
                // optional native hook
            }
        }
    }

    public track(event: MtTelemetryEventName, props: Record<string, string | number | boolean> = {}): void {
        if (!this._consentGranted && event !== 'app_launch') return;

        const entry: MtTelemetryEntry = { ts: Date.now(), event, props };
        this._ring.push(entry);
        if (this._ring.length > MageTowerTelemetry.MAX_RING) {
            this._ring.shift();
        }

        if (!this._consentGranted) return;

        try {
            const g = globalThis as {
                __TAPTAP_SDK__?: { trackEvent?: (name: string, payloadJson: string) => void };
                wx?: { reportEvent?: (name: string, data: Record<string, string | number | boolean>) => void };
                tt?: { reportAnalytics?: (name: string, data: Record<string, string | number | boolean>) => void };
            };
            if (g.__TAPTAP_SDK__?.trackEvent) {
                g.__TAPTAP_SDK__.trackEvent(event, JSON.stringify(props));
            }
            if (g.wx?.reportEvent) {
                g.wx.reportEvent(event, props);
            } else if (g.tt?.reportAnalytics) {
                g.tt.reportAnalytics(event, props);
            }
        } catch {
            // Never throw from analytics
        }
    }

    public getRecentEvents(): readonly MtTelemetryEntry[] {
        return this._ring;
    }
}
