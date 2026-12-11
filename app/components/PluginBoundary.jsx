import { Component } from 'react'

/**
 * Filet de sécurité autour de l'affichage d'une extension :
 * si elle plante, on n'affiche rien à sa place, le reste de la page continue de fonctionner.
 */
export class PluginBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { erreur: false }
  }

  static getDerivedStateFromError() {
    return { erreur: true }
  }

  componentDidCatch(error) {
    console.error(`Extension « ${this.props.id} » :`, error)
  }

  render() {
    return this.state.erreur ? null : this.props.children
  }
}
