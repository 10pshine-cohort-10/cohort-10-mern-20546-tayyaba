import { useEffect } from 'react';
import { useEditor, useEditorState, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { toast } from 'react-toastify';
import useSpeechRecognition from '../hooks/useSpeechRecognition';
import {
  IconBold, IconItalic, IconUnderline, IconStrike, IconHighlight, IconBullets, IconNumbers, IconTasks,
  IconQuote, IconCode, IconLink, IconUndo, IconRedo, IconDivider, IconMic,
} from './Icons';

const ToolButton = ({ label, active, disabled, onClick, children }) => (
  <button type="button" className={`tool ${active ? 'is-active' : ''}`} onClick={onClick} disabled={disabled}
    aria-label={label} aria-pressed={active} title={label}>
    {children}
  </button>
);

/** Inserts a dictated phrase at the cursor, adding a space when it follows other text. */
const insertSpeech = (editor, text) => {
  if (!text || editor.isDestroyed) return;
  const { from, $from } = editor.state.selection;
  const before = $from.parent.isTextblock ? editor.state.doc.textBetween($from.start(), from) : '';
  editor.commands.insertContent({ type: 'text', text: before && !/\s$/.test(before) ? ` ${text}` : text });
};

function Toolbar({ editor, voice }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'),
      highlight: e.isActive('highlight'), h1: e.isActive('heading', { level: 1 }), h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }), bullet: e.isActive('bulletList'), ordered: e.isActive('orderedList'),
      task: e.isActive('taskList'), quote: e.isActive('blockquote'), code: e.isActive('codeBlock'), link: e.isActive('link'),
      canUndo: e.can().undo(), canRedo: e.can().redo(),
    }),
  });

  const chain = () => editor.chain().focus();
  const setLink = () => {
    if (s.link) return chain().unsetLink().run();
    const url = window.prompt('Link URL', 'https://');
    if (!url || url === 'https://') return undefined;
    return chain().extendMarkRange('link').setLink({ href: url }).run();
  };

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <div className="tool-group">
        {[1, 2, 3].map((level) => (
          <ToolButton key={level} label={`Heading ${level}`} active={s[`h${level}`]} onClick={() => chain().toggleHeading({ level }).run()}>
            <span className="tool-text">H{level}</span>
          </ToolButton>
        ))}
      </div>
      <div className="tool-group">
        <ToolButton label="Bold (Ctrl+B)" active={s.bold} onClick={() => chain().toggleBold().run()}><IconBold size={16} /></ToolButton>
        <ToolButton label="Italic (Ctrl+I)" active={s.italic} onClick={() => chain().toggleItalic().run()}><IconItalic size={16} /></ToolButton>
        <ToolButton label="Underline (Ctrl+U)" active={s.underline} onClick={() => chain().toggleUnderline().run()}><IconUnderline size={16} /></ToolButton>
        <ToolButton label="Strikethrough" active={s.strike} onClick={() => chain().toggleStrike().run()}><IconStrike size={16} /></ToolButton>
        <ToolButton label="Highlight" active={s.highlight} onClick={() => chain().toggleHighlight().run()}><IconHighlight size={16} /></ToolButton>
        <ToolButton label="Link" active={s.link} onClick={setLink}><IconLink size={16} /></ToolButton>
      </div>
      <div className="tool-group">
        <ToolButton label="Bullet list" active={s.bullet} onClick={() => chain().toggleBulletList().run()}><IconBullets size={16} /></ToolButton>
        <ToolButton label="Numbered list" active={s.ordered} onClick={() => chain().toggleOrderedList().run()}><IconNumbers size={16} /></ToolButton>
        <ToolButton label="Checklist" active={s.task} onClick={() => chain().toggleTaskList().run()}><IconTasks size={16} /></ToolButton>
        <ToolButton label="Quote" active={s.quote} onClick={() => chain().toggleBlockquote().run()}><IconQuote size={16} /></ToolButton>
        <ToolButton label="Code block" active={s.code} onClick={() => chain().toggleCodeBlock().run()}><IconCode size={16} /></ToolButton>
        <ToolButton label="Divider" onClick={() => chain().setHorizontalRule().run()}><IconDivider size={16} /></ToolButton>
      </div>
      <div className="tool-group tool-group-end">
        <ToolButton label={voice.listening ? 'Stop voice typing' : 'Voice typing'} active={voice.listening} onClick={voice.toggle}><IconMic size={16} /></ToolButton>
        <ToolButton label="Undo (Ctrl+Z)" disabled={!s.canUndo} onClick={() => chain().undo().run()}><IconUndo size={16} /></ToolButton>
        <ToolButton label="Redo (Ctrl+Shift+Z)" disabled={!s.canRedo} onClick={() => chain().redo().run()}><IconRedo size={16} /></ToolButton>
      </div>
    </div>
  );
}

/** Rich-text editor (TipTap / ProseMirror). Emits sanitisable HTML plus a plain-text copy for word counts. */
export default function RichEditor({ content, onChange, placeholder = 'Start writing… (type / for nothing, just write ✍️)' }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false, autolink: true, defaultProtocol: 'https' } }),
      Placeholder.configure({ placeholder }),
      Highlight,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content,
    editorProps: { attributes: { class: 'prose', 'aria-label': 'Note content', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor: e }) => onChange({ html: e.isEmpty ? '' : e.getHTML(), text: e.getText() }),
  });

  // Load content that arrives after the editor mounted (e.g. when editing an existing note).
  useEffect(() => {
    if (!editor || editor.isDestroyed || editor.isFocused || content === undefined) return;
    if (content !== (editor.isEmpty ? '' : editor.getHTML())) {
      editor.commands.setContent(content || '', { emitUpdate: false });
    }
  }, [content, editor]);

  const speech = useSpeechRecognition({ onText: (text) => insertSpeech(editor, text), onError: (message) => toast.error(message) });

  if (!editor) return null;

  const toggleVoice = () => {
    if (!speech.supported) {
      toast.info('Voice typing works in Chrome and Edge. This browser does not support it.');
    } else if (speech.listening) {
      speech.stop();
    } else {
      editor.commands.focus();
      speech.start();
    }
  };

  return (
    <div className="rich-editor">
      <Toolbar editor={editor} voice={{ listening: speech.listening, toggle: toggleVoice }} />
      {speech.listening && (
        <div className="voice-bar" role="status">
          <span className="voice-dot" /> {speech.interim || 'Listening… start speaking'}
        </div>
      )}
      <EditorContent editor={editor} className="editor-surface" />
    </div>
  );
}
