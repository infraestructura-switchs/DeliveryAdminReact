import { useEffect, useRef } from 'react';

const tags=new Set(['p','div','br','strong','b','em','i','u','ul','ol','li','h2','h3','blockquote']);
export function safeInstitutionalHtml(value:string) {
  return value.replace(/<[^>]*>|[<>]/g,token=>{
    const match=/^<(\/?)([a-z0-9]+)\s*\/?>$/i.exec(token);
    if(match&&tags.has(match[2]!.toLowerCase()))return '<'+match[1]+match[2]!.toLowerCase()+'>';
    return token.replace(/</g,'&lt;').replace(/>/g,'&gt;');
  });
}
export function InstitutionalEditor({label,value,onChange}:{label:string;value:string;onChange:(v:string)=>void}) {
  const editor=useRef<HTMLDivElement>(null);
  const last=useRef<string|null>(null);
  useEffect(()=>{
    if(editor.current&&last.current!==value){
      editor.current.innerHTML=safeInstitutionalHtml(value);
      last.current=value;
    }
  },[value]);
  function changed(){
    if(!editor.current)return;
    const next=safeInstitutionalHtml(editor.current.innerHTML);
    last.current=next;
    onChange(next);
  }
  function format(command:string){
    editor.current?.focus();
    document.execCommand(command,false);
    changed();
  }
  return <div className="institutional-editor">
    <span>{label}</span>
    <div className="form-actions" role="group" aria-label={'Formato de '+label}>
      {([['bold','Negrita'],['italic','Cursiva'],['underline','Subrayado'],['insertUnorderedList','Lista'],['insertOrderedList','Lista numerada']] as const)
        .map(([command,name])=><button key={command} type="button" className="button small"
          onMouseDown={e=>e.preventDefault()} onClick={()=>format(command)}>{name}</button>)}
    </div>
    <div ref={editor} className="institutional-preview institutional-input" contentEditable
      role="textbox" aria-label={label} aria-multiline="true" onInput={changed} onDrop={e=>e.preventDefault()}
      onPaste={e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));changed();}}/>
  </div>;
}
