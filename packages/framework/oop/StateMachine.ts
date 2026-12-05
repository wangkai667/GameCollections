import { BaseState } from './BaseState';

export class StateMachine<TContext> {
    private readonly _states = new Map<string, BaseState<TContext>>();
    private readonly _ctx: TContext;
    private _current: BaseState<TContext> | null = null;

    constructor(context: TContext) {
        this._ctx = context;
    }

    public get currentName(): string | null {
        return this._current ? this._current.name : null;
    }

    public register(state: BaseState<TContext>): this {
        this._states.set(state.name, state);
        return this;
    }

    public transitionTo(stateName: string): void {
        const next = this._states.get(stateName);
        if (!next) {
            throw new Error(`StateMachine: unknown state "${stateName}"`);
        }
        if (this._current) {
            this._current.onExit(this._ctx);
        }
        this._current = next;
        this._current.onEnter(this._ctx);
    }

    public update(dt: number, unscaledDt: number): void {
        if (this._current) {
            this._current.onUpdate(this._ctx, dt, unscaledDt);
        }
    }
}
