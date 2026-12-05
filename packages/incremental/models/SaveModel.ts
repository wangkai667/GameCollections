import { PlatformManager } from '../../framework/platform/PlatformManager';
import { MetaProgressModel, MetaProgressSnapshot } from './MetaProgressModel';
import { SkillTreeModel, SkillTreeSnapshot } from './SkillTreeModel';

interface CombinedSaveV2 {
    tree: SkillTreeSnapshot;
    meta?: MetaProgressSnapshot;
}

export class SaveModel {
    private readonly _storageKey: string;
    private readonly _platform: PlatformManager;

    constructor(gameId: string, platform: PlatformManager) {
        this._storageKey = `three_in_one:${gameId}:save_v1`;
        this._platform = platform;
    }

    public loadInto(tree: SkillTreeModel, meta?: MetaProgressModel): boolean {
        const raw = this._platform.getStorage(this._storageKey);
        if (!raw) return false;
        return this.importRawJson(raw, tree, meta);
    }

    public save(tree: SkillTreeModel, meta?: MetaProgressModel): void {
        try {
            const payload: CombinedSaveV2 = {
                tree: tree.toSnapshot(),
                meta: meta ? meta.toSnapshot() : undefined,
            };
            this._platform.setStorage(this._storageKey, JSON.stringify(payload));
        } catch {
            // Ignore storage quota errors
        }
    }

    public exportSaveCode(tree: SkillTreeModel, meta?: MetaProgressModel): string {
        const payload: CombinedSaveV2 = {
            tree: tree.toSnapshot(),
            meta: meta ? meta.toSnapshot() : undefined,
        };
        const json = JSON.stringify(payload);
        if (typeof btoa === 'function') {
            return btoa(unescape(encodeURIComponent(json)));
        }
        return json;
    }

    public importSaveCode(code: string, tree: SkillTreeModel, meta?: MetaProgressModel): boolean {
        const trimmed = code.trim();
        if (!trimmed) return false;
        try {
            const json =
                trimmed.startsWith('{')
                    ? trimmed
                    : typeof atob === 'function'
                    ? decodeURIComponent(escape(atob(trimmed)))
                    : trimmed;
            const ok = this.importRawJson(json, tree, meta);
            if (ok) this.save(tree, meta);
            return ok;
        } catch {
            return false;
        }
    }

    private importRawJson(raw: string, tree: SkillTreeModel, meta?: MetaProgressModel): boolean {
        try {
            const parsed = JSON.parse(raw) as CombinedSaveV2 & Partial<SkillTreeSnapshot>;
            if (parsed.tree) {
                tree.loadSnapshot(parsed.tree);
                if (meta && parsed.meta) meta.loadSnapshot(parsed.meta);
                return true;
            }
            // Backward compatibility with v1 snapshot
            tree.loadSnapshot(parsed);
            return true;
        } catch {
            return false;
        }
    }

    public clear(): void {
        this._platform.removeStorage(this._storageKey);
    }
}
