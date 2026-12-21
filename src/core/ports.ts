import { newSignal, type Signal } from './model.js';
export interface PortSpec {
    name: string;
    type: Signal['type'];
}
/** Small ANSI-style port declaration reader, not a Verilog compiler. */
export function parsePorts(text: string): PortSpec[] {
    const clean = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const direction = /\b(?:input|output|inout)\b/g;
    const starts = [...clean.matchAll(direction)];
    const result: PortSpec[] = [], seen = new Set<string>();
    const add = (name: string, vector: boolean) => {
        if (seen.has(name))
            return;
        seen.add(name);
        const clock = /^(?:(?:[a-z0-9]+_)*)(?:clk|clock)(?:_(?:i|o|in|out|[0-9]+))?$/i.test(name);
        result.push({ name, type: vector ? 'bus' : clock ? 'clock' : 'digital' });
    };
    if (!starts.length) {
        for (const raw of clean.split(/[\r\n,;]+/)) {
            const match = raw.trim().match(/^(\w+)\s*(\[[^\]]+\])?$/);
            if (match && /^[A-Za-z_][\w$]*$/.test(match[1]!))
                add(match[1]!, !!match[2]);
        }
        return result;
    }
    for (let i = 0; i < starts.length; i++) {
        const start = starts[i]!, end = starts[i + 1]?.index ?? clean.length;
        const declaration = clean.slice(start.index! + start[0].length, end).split(/[;)\n]\s*(?:endmodule\b|assign\b|always\b|wire\b|logic\b)/)[0]!.split(/[;)]/)[0]!;
        const vector = /\[[^\]]+\]/.test(declaration);
        const names = declaration.replace(/\[[^\]]+\]/g, ' ').replace(/\b(?:wire|reg|logic|bit|signed|unsigned|var|tri)\b/g, ' ');
        for (const part of names.split(',')) {
            const m = part.trim().match(/^([A-Za-z_][\w$]*)$/);
            if (m)
                add(m[1]!, vector);
        }
    }
    return result;
}
export function makePorts(text: string, existing: readonly Signal[]): Signal[] {
    const names = new Set(existing.map(s => s.name));
    return parsePorts(text).filter(s => !names.has(s.name)).map(s => newSignal(s.type, s.name));
}
