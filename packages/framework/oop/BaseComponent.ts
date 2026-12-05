import { IDisposable } from '../interfaces/IDisposable';
import { IUpdatable } from '../interfaces/IUpdatable';
import type { BaseEntity } from './BaseEntity';

export abstract class BaseComponent implements IUpdatable, IDisposable {
    public owner: BaseEntity | null = null;
    public enabled = true;

    public onAttach(owner: BaseEntity): void {
        this.owner = owner;
    }

    public onDetach(): void {
        this.owner = null;
    }

    public update(_dt: number, _unscaledDt: number): void {
        // Optional override
    }

    public dispose(): void {
        this.owner = null;
    }
}
