// Freitext-Editor der Retrospektive. Wird erst bei Bedarf geladen (eigener Baustein, siehe RetroMonth).
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { mergeAttributes, Node } from '@tiptap/core'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { TableKit } from '@tiptap/extension-table'
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState, type NodeViewProps } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import type { RichNode } from '../types'
import { GoalChip } from './GoalChip'
import { GoalPicker } from './GoalPicker'

const Ziel = Node.create({
  name: 'ziel',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes: () => ({ id: { default: null, parseHTML: (el: HTMLElement) => el.dataset.ziel, renderHTML: (a) => ({ 'data-ziel': a.id }) } }),
  parseHTML: () => [{ tag: 'span[data-ziel]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes)],
  addNodeView: () => ReactNodeViewRenderer(ChipView),
})

function ChipView({ node }: NodeViewProps) {
  return <NodeViewWrapper as="span"><GoalChip id={String(node.attrs.id)} /></NodeViewWrapper>
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export default function RetroEditor({ doc, onSave, label }: { doc: RichNode | null; onSave: (doc: RichNode) => void; label: string }) {
  const [picking, setPicking] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pending = useRef<RichNode | null>(null)
  const save = useRef(onSave)
  useEffect(() => { save.current = onSave })
  const flush = () => {
    clearTimeout(timer.current)
    if (pending.current) save.current(pending.current)
    pending.current = null
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, link: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({ table: { resizable: false, renderWrapper: true } }),
      Ziel,
    ],
    content: doc,
    editorProps: { attributes: { class: 'rich', role: 'textbox', 'aria-multiline': 'true', 'aria-label': label } },
    onUpdate: ({ editor: e }) => {
      pending.current = e.getJSON() as RichNode
      clearTimeout(timer.current)
      timer.current = setTimeout(flush, 800)
    },
    onBlur: flush,
  })

  // Beim Schließen der Fläche oder der App nichts verlieren
  useEffect(() => {
    const hide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  // Änderungen von außen (anderes Gerät, Haken im Ziel) übernehmen, aber nie mitten im Schreiben
  useEffect(() => {
    if (!editor || editor.isDestroyed || !doc || pending.current || editor.isFocused) return
    if (!same(editor.getJSON(), doc)) editor.commands.setContent(doc, { emitUpdate: false })
  }, [editor, doc])

  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h: e.isActive('heading'), b: e.isActive('bold'), ul: e.isActive('bulletList'), todo: e.isActive('taskList'),
      table: e.isFocused && e.isActive('table'), undo: e.can().undo(), empty: e.isEmpty,
    }),
  })
  const run = () => editor.chain().focus()
  const tool = (name: string, action: () => void, active?: boolean, text?: ReactNode, disabled?: boolean) => (
    <button type="button" aria-label={name} title={name} aria-pressed={active} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={action}>{text ?? name}</button>
  )
  const template = () => {
    const h = (text: string): RichNode => ({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] })
    const ul: RichNode = { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }] }
    const todo: RichNode = { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph' }] }] }
    editor.commands.setContent({ type: 'doc', content: [h('Das lief gut'), ul, h('Das lief nicht so gut'), ul, h('Das nehmen wir uns vor'), todo, h('Unser Fazit'), { type: 'paragraph' }] })
  }

  return (
    <div className="editor">
      <div className="werkzeug" role="toolbar" aria-label="Textformatierung">
        {tool('Ziel verknüpfen', () => setPicking(true), undefined, <span className="werkzeug-haupt">Ziel verknüpfen</span>)}
        {tool('Überschrift', () => run().toggleHeading({ level: 2 }).run(), on.h)}
        {tool('Fett', () => run().toggleBold().run(), on.b, <strong>Fett</strong>)}
        {tool('Stichpunkte', () => run().toggleBulletList().run(), on.ul, '• Stichpunkte')}
        {tool('Checkboxen', () => run().toggleTaskList().run(), on.todo, '☑ Checkboxen')}
        {!on.table && tool('Tabelle einfügen', () => run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), undefined, '▦ Tabelle')}
        {tool('Rückgängig', () => run().undo().run(), undefined, '↶', !on.undo)}
        {on.table && (
          <span className="werkzeug-tabelle">
            {tool('Zeile einfügen', () => run().addRowAfter().run(), undefined, '+ Zeile')}
            {tool('Spalte einfügen', () => run().addColumnAfter().run(), undefined, '+ Spalte')}
            {tool('Zeile löschen', () => run().deleteRow().run(), undefined, '− Zeile')}
            {tool('Spalte löschen', () => run().deleteColumn().run(), undefined, '− Spalte')}
            {tool('Tabelle löschen', () => run().deleteTable().run())}
          </span>
        )}
      </div>
      {on.empty && (
        <p className="muted editor-start">
          Schreibt einfach los oder <button type="button" className="link" onClick={template}>startet mit einer Vorlage</button>.
        </p>
      )}
      <EditorContent editor={editor} />
      {picking && (
        <GoalPicker
          onClose={() => setPicking(false)}
          onPick={(id) => {
            setPicking(false)
            run().insertContent([{ type: 'ziel', attrs: { id } }, { type: 'text', text: ' ' }]).run()
          }}
        />
      )}
    </div>
  )
}
