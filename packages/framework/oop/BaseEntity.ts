import { IDisposable } from '../interfaces/IDisposable';
import { IPoolable } from '../interfaces/IPoolable';
import { IUpdatable } from '../interfaces/IUpdatable';
import { BaseComponent } from './BaseComponent';

let nextEntityId = 1;

export class BaseEntity implements IUpdatable, IPoolable, IDisposable {
    public readonly id: number;
    public x = 0;
    public y = 0;
    public vx = 0;
    public vy = 0;
    public radius = 16;
    public rotation = 0;
    public active = true;

    private readonly _components: BaseComponent[] = [];

    constructor() {
        this.id = nextEntityId++;
    }

    public addComponent<T extends BaseComponent>(component: T): T {
        this._components.push(component);
        component.onAttach(this);
        return component;
    }

    public getComponent<T extends BaseComponent>(ctor: new (...args: never[]) => T): T | null {
        for (let i = 0; i < this._components.length; i++) {
            const comp = this._components[i];
            if (comp instanceof ctor) return comp;
        }
        return null;
    }

    public update(dt: number, unscaledDt: number): void {
        if (!this.active) return;
        for (let i = 0; i < this._components.length; i++) {
            const comp = this._components[i];
            if (comp.enabled) {
                comp.update(dt, unscaledDt);
            }
        }
    }

    public onSpawn(): void {
        this.active = true;
        this.vx = 0;
        this.vy = 0;
        this.rotation = 0;
    }

    public onDespawn(): void {
        this.active = false;
    }

    public dispose(): void {
        for (let i = 0; i < this._components.length; i++) {
            this._components[i].onDetach();
            this._components[i].dispose();
        }
        this._components.length = 0;
        this.active = false;
    }
}
