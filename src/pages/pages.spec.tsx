import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { api } from '../api/client'
import { renderApp } from '../test/render'

/** Integration tests: real routes, real query cache, fake API. */
describe('pages', () => {
  it('board shows each card in its status column', async () => {
    renderApp('/')

    const interview = await screen.findByRole('region', { name: /Interview/ })
    expect(within(interview).getByText('Northwind Analytics')).toBeInTheDocument()
    const offer = screen.getByRole('region', { name: /Offer/ })
    expect(within(offer).getByText('Atlas Learning')).toBeInTheDocument()
  })

  it('board moves a card to the next status and saves it', async () => {
    renderApp('/')

    const applied = await screen.findByRole('region', { name: /Applied/ })
    const card = within(applied).getByText('Bluefin Logistics').closest('li')!
    await userEvent.click(within(card).getByRole('button', { name: /Move to Interview/ }))

    const interview = screen.getByRole('region', { name: /Interview/ })
    expect(await within(interview).findByText('Bluefin Logistics')).toBeInTheDocument()
    expect((await api.get('a2')).status).toBe('Interview')
  })

  it('list filters by status through the URL', async () => {
    const { router } = renderApp('/applications?status=Offer')

    expect(await screen.findByText('Atlas Learning')).toBeInTheDocument()
    expect(screen.queryByText('Northwind Analytics')).not.toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText(/Status/), '')
    expect(router.state.location.search).toBe('')
    expect(await screen.findByText('Northwind Analytics')).toBeInTheDocument()
  })

  it('new application is saved and opens its page', async () => {
    const { router } = renderApp('/applications/new')

    await userEvent.type(await screen.findByLabelText('Company'), 'Contoso')
    await userEvent.type(screen.getByLabelText('Role'), 'Vue Developer')
    await userEvent.click(screen.getByRole('button', { name: 'Add application' }))

    expect(await screen.findByRole('heading', { name: /Contoso/ })).toBeInTheDocument()
    expect(router.state.location.pathname).toMatch(/^\/applications\/[\w-]+$/)
    expect((await api.list()).some((a) => a.company === 'Contoso')).toBe(true)
  })

  it('detail page says when an id does not exist', async () => {
    renderApp('/applications/missing')
    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
  })
})
