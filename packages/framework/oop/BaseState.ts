export abstract class BaseState<TContext> {
    public abstract readonly name: string;

    public onEnter(_ctx: TContext): void {
        // Optional override
    }

    public onUpdate(_ctx: TContext, _dt: number, _unscaledDt: number): void {
        // Optional override
    }

    public onExit(_ctx: TContext): void {
        // Optional override
    }
}
