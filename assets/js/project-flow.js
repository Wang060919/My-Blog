// All illustration content is static HTML. These finite cues are examples, never live output.
export function animateProjectFlow(flow, animate, lead = 0) {
  if (!flow) return;
  const get = selector => flow.querySelector(selector);
  if (flow.dataset.flow === 'translation') {
    animate(get('.selection-mark'), [{transform:'scaleX(0)',opacity:.15},{transform:'scaleX(1)',opacity:1}],560,260+lead,'cubic-bezier(.4,0,.2,1)');
    animate(get('.selection-shortcut'), [{opacity:0,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],180,620+lead);
    animate(get('.flow-float'), [{opacity:0,transform:'translate(12px,9px) scale(.97)'},{opacity:1,transform:'translate(0,0) scale(1)'}],480,780+lead);
    animate(get('.flow-result'), [{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],620,1010+lead);
  } else if (flow.dataset.flow === 'museum') {
    animate(get('.slot-glow'), [{opacity:.2,transform:'scale(.82)'},{opacity:1,transform:'scale(1)'}],420,140+lead);
    animate(get('.slot-reticle'), [{opacity:0,transform:'scale(1.1)'},{opacity:1,transform:'scale(1)'}],360,260+lead);
    animate(get('.museum-placard'), [{opacity:0,transform:'translateX(10px)'},{opacity:1,transform:'translateX(0)'}],420,340+lead);
    animate(get('.placard-story'), [{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],520,560+lead);
    flow.querySelectorAll('.audio-bars i').forEach((bar, index) => {
      animate(bar, [{transform:'scaleY(.35)'},{transform:'scaleY(1)'},{transform:'scaleY(.65)'}], 460, 760 + index * 60 + lead, 'ease-in-out');
    });
  } else if (flow.dataset.flow === 'workbench') {
    animate(get('.wb-file-active'), [{opacity:.45,transform:'translateX(-4px)'},{opacity:1,transform:'translateX(0)'}],300,140+lead);
    animate(get('.wb-ref-chip'), [{opacity:0,transform:'translateY(-4px) scale(.95)'},{opacity:1,transform:'translateY(0) scale(1)'}],320,280+lead);
    animate(get('.wb-agent-card'), [{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],380,420+lead);
    flow.querySelectorAll('.wb-agent-card li').forEach((item, index) => {
      animate(item, [{opacity:0,transform:'translateX(-5px)'},{opacity:1,transform:'translateX(0)'}], 280, 580 + index * 110 + lead);
    });
  } else if (flow.dataset.flow === 'graph') {
    flow.querySelectorAll('[data-graph-line]').forEach((path, index) => {
      const length = path.getTotalLength();
      animate(path, [{strokeDasharray:`${length}`,strokeDashoffset:length},{strokeDasharray:`${length}`,strokeDashoffset:0}], 520, 220 + index * 120 + lead);
    });
    flow.querySelectorAll('.graph-step').forEach((step, index) => {
      animate(step, [{opacity:0,transform:'translateX(8px)'},{opacity:1,transform:'translateX(0)'}], 340, 620 + index * 140 + lead);
    });
  } else if (flow.dataset.flow === 'signal') {
    flow.querySelectorAll('[data-signal-line]').forEach((path,index)=>{
      const length=path.getTotalLength();
      animate(path,[{strokeDasharray:`${length}`,strokeDashoffset:length},{strokeDasharray:`${length}`,strokeDashoffset:0}],500,160+index*110+lead);
    });
    flow.querySelectorAll('.signal-packets path').forEach((path,index)=>{
      const length=path.getTotalLength();
      animate(path,[{opacity:0,strokeDasharray:`16 ${length}`,strokeDashoffset:16},{opacity:1,strokeDasharray:`16 ${length}`,strokeDashoffset:0,offset:.12},{opacity:1,strokeDasharray:`16 ${length}`,strokeDashoffset:-length,offset:.9},{opacity:0,strokeDasharray:`16 ${length}`,strokeDashoffset:-length}],640,600+index*470+lead,'linear');
    });
    animate(get('.display-light'),[{opacity:.08},{opacity:.75}],360,1350+lead);
    animate(get('.display-wave'),[{clipPath:'inset(0 100% 0 0)',opacity:.15},{clipPath:'inset(0 0% 0 0)',opacity:1}],520,1490+lead);
    animate(get('.chip-led'),[{opacity:.3},{opacity:1},{opacity:.6},{opacity:1}],420,960+lead);
  } else if (flow.dataset.flow === 'request') {
    animate(get('.terminal-input'),[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],650,220+lead,'steps(9,end)');
    flow.querySelectorAll('.request-dots i').forEach((dot,index)=>animate(dot,[{opacity:.2,transform:'translateY(0)'},{opacity:1,transform:'translateY(-2px)'},{opacity:.2,transform:'translateY(0)'}],380,820+index*120+lead,'ease-in-out'));
    // Show one complete response: the verified Python exercise does not promise streaming.
    animate(get('.terminal-output'),[{opacity:0,clipPath:'inset(0 0 100% 0)',transform:'translateY(5px)'},{opacity:1,clipPath:'inset(0 0 0% 0)',transform:'translateY(0)'}],420,1340+lead);
  }
}
