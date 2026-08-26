import { render, screen, fireEvent } from '@testing-library/react';
import SelectionBar from './SelectionBar';

/* The bar used to appear only once something was selected, which meant bulk
 * download advertised itself only to people who had already found it. It is now
 * always present: a resting state that says what selecting does, and an active
 * state once something is ticked. */

const setup = (props = {}) =>
  render(
    <SelectionBar
      selectedCount={0}
      selectableCount={19}
      onSelectAll={() => {}}
      onClear={() => {}}
      onDownload={() => {}}
      {...props}
    />
  );

describe('resting state', () => {
  it('tells you what selecting is for before anything is selected', () => {
    setup();
    expect(screen.getByText(/select .* to download/i)).toBeInTheDocument();
  });

  it('offers select-all without needing a selection first', () => {
    setup();
    expect(screen.getByRole('button', { name: /select all 19/i })).toBeInTheDocument();
  });

  it('does not show a download button with nothing selected', () => {
    setup();
    expect(screen.queryByRole('button', { name: /download zip/i })).not.toBeInTheDocument();
  });

  it('renders nothing at all when there is nothing selectable', () => {
    const { container } = setup({ selectableCount: 0 });
    expect(container).toBeEmptyDOMElement();
  });

  it('select-all fires with nothing selected', () => {
    const onSelectAll = vi.fn();
    setup({ onSelectAll });
    fireEvent.click(screen.getByRole('button', { name: /select all 19/i }));
    expect(onSelectAll).toHaveBeenCalled();
  });
});

describe('active state', () => {
  it('shows the count once something is selected', () => {
    setup({ selectedCount: 3 });
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText(/selected/i)).toBeInTheDocument();
  });

  it('shows the download button', () => {
    setup({ selectedCount: 3 });
    expect(screen.getByRole('button', { name: /download zip/i })).toBeInTheDocument();
  });

  it('reports a page total when one is given', () => {
    setup({ selectedCount: 3, pageCount: 23 });
    expect(screen.getByText(/23 pages/)).toBeInTheDocument();
  });

  it('says "page" not "pages" for a single page', () => {
    setup({ selectedCount: 1, pageCount: 1 });
    expect(screen.getByText(/1 page(?!s)/)).toBeInTheDocument();
  });

  it('omits the page total when it is not known', () => {
    setup({ selectedCount: 3 });
    expect(screen.queryByText(/pages/)).not.toBeInTheDocument();
  });

  it('clears the selection', () => {
    const onClear = vi.fn();
    setup({ selectedCount: 3, onClear });
    fireEvent.click(screen.getByRole('button', { name: /clear/i }));
    expect(onClear).toHaveBeenCalled();
  });

  it('shows build progress instead of the download label while zipping', () => {
    setup({ selectedCount: 3, progress: { done: 1, total: 3 } });
    expect(screen.getByText(/building 1\/3/i)).toBeInTheDocument();
  });

  it('disables the download button while zipping', () => {
    setup({ selectedCount: 3, progress: { done: 1, total: 3 } });
    expect(screen.getByRole('button', { name: /building/i })).toBeDisabled();
  });

  it('hides select-all once everything is already selected', () => {
    setup({ selectedCount: 19, selectableCount: 19 });
    expect(screen.queryByRole('button', { name: /select all/i })).not.toBeInTheDocument();
  });
});
