// Contrato dos valores que o mod guarda em $.state.
export type Tique = number

declare module 'claude-code' {
  interface PluginState {
    'chuva-matrix': { tique: Tique }
  }
}
