// A small picture for bragging: the time, the place on the list and the car.
export const BANNER_WIDTH=1200, BANNER_HEIGHT=300;
const FONT="Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',Arial,sans-serif";

// Call right after a chase-camera render, before the browser clears the canvas.
export function drawBanner(scene,{name,time,heading,detail}){
  const canvas=document.createElement("canvas");
  canvas.width=BANNER_WIDTH;canvas.height=BANNER_HEIGHT;
  const c=canvas.getContext("2d");
  c.fillStyle="#131c33";c.fillRect(0,0,BANNER_WIDTH,BANNER_HEIGHT);
  // The car sits on the centre line, a little below the middle when upright.
  const wide=640, tall=scene.height>scene.width;
  const sw=Math.min(scene.width,scene.height*(tall?.62:1.2)), sh=sw*BANNER_HEIGHT/wide;
  const sy=Math.max(0,Math.min(scene.height-sh,scene.height*(tall?.56:.62)-sh/2));
  c.imageSmoothingQuality="high";
  c.drawImage(scene,(scene.width-sw)/2,sy,sw,sh,BANNER_WIDTH-wide,0,wide,BANNER_HEIGHT);
  const fade=c.createLinearGradient(BANNER_WIDTH-wide,0,BANNER_WIDTH-wide+230,0);
  fade.addColorStop(0,"#131c33");fade.addColorStop(1,"#131c3300");
  c.fillStyle=fade;c.fillRect(BANNER_WIDTH-wide-1,0,232,BANNER_HEIGHT);
  c.fillStyle="#ff6a1f";c.fillRect(0,0,12,BANNER_HEIGHT);
  const text=(value,y,size,color,weight,style="")=>{
    c.font=`${style} ${weight} ${size}px ${FONT}`;c.fillStyle=color;c.fillText(value,44,y,560);
  };
  text(heading,58,32,"#ffb866",800);
  text(time,178,122,"#fff6e2",900,"italic");
  text(name,232,44,"#fff6e2",800);
  text(detail,274,27,"#c3cbdc",600);
  return canvas;
}
