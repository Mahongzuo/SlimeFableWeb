import {addPhrases} from '../i18n/locale';
import type {WinterChapter} from './december-guide';

// One row per mechanism. Each step pairs a short HUD label with its control.
const steps:Record<string,string[]>={
 balance:['Zero the scale','Flatten (C) on the center ring. Press F when the pointer settles.','Choose a case','Press F on either front pad to lift a case.','Deliver both cases','Take each case to the rear pan on its side and press F.','Seal the cases'],
 clock:['Pick a window','Flatten on the left or jump on the right. Press F as the pendulum swings your way.','Light the other window','Switch posture and press F as the pendulum reaches the other side.','Light the center','Press F at the middle ring when the pendulum hangs straight down.','Ring the bell'],
 lotus:['Catch a ripple','Flatten left at high tide or jump right at low tide. Press F.','Guide both streams','Walk through both ripples to the flower. Repeat on the opposite bank.','Open the lotus'],
 bulbs:['Open the case','Send a clone with G to hold the lid at the front left.','Carry two lights','Flatten at the central case and press F. Use F on two empty sockets.','Light the other two','Collect two more lights and press F at each dark socket.','Open the display'],
 compass:['Choose a sight','Move slightly inward. Flatten on the left or jump on the right. Press F at the notch.','Align the other arc','Use the other posture and line up the second arc with the same pin. Press F.','Mark the crossing','Flatten at the harbor marker and press F.','Light the beacon'],
 earthrise:['Choose a view','Press F at either handwheel to choose a side.','Level the horizon','Flatten at the center. Press F when the rim lines up with the gold line.','Catch Earthrise','Return to your side. Stand up, jump and press F when Earth is in frame.','Print the photo'],
 rubbing:['Pin the paper','Cast a clone with G to hold the front left corner.','Choose an edge','Flatten (C) at either edge and press F.','Take the rubbing','Stay flat and move through the middle and opposite rings.','File the rubbing'],
 concert:['Pick the first pipe','Press F at either footplate to set the order.','Pump the bellows','Flatten at the center and press F when the bellows fill to the mark.','Play in time','Press F as the bar swings to the chosen side. Stand up and repeat opposite.','Open the score'],
 arch:['Brace the center','Send a clone with G to the front left rope.','Start the arch','Flatten at either winch and press F to raise one section.','Balance the banks','Raise each side twice. Keep the two sides within one step.','Place the keystone'],
 contacts:['Take a probe','Press F at either pad to take a probe.','Align the tip','Flatten and slide slightly inward until the tip catches. Press F and repeat opposite.','Compare traces','Press F at the central display to overlay both curves.','Print both traces'],
 binding:['Lift a proof','Press F at either stack.','Fit both pages','Flatten at the matching inner slot and press F. Repeat with the other page.','Thread the spine','Cross the left slot, then the right. Press F on the right to tighten.','Close the book'],
 layers:['Choose a plate','Press F to lift the white lunar plate or the blue Earth plate.','Align the first layer','Flatten at the inner pad on the same side. Move inward and press F when the crosses meet.','Print the other color','Take the other plate and repeat on its side.','Clip the photo'],
 dispatch:['Hold the rollers','Use G at the front left roller to hold the paper.','Lift a message','Press F at either end of the paper roll.','Copy both messages','Flatten at the center and press F when the drum mark faces up. Repeat opposite.','Stamp the receipt'],
 mirrors:['Choose a wing','Press F beside a mirror rail.','Merge the stars','C changes tilt. Press F inside the target, then match the other spot to the first.','Focus the light','Flatten to raise the focus or stand to lower it. Press F at the smallest halo.','Reveal the image'],
 phonics:['Pick an initial','Press F on the left for sh or the right for w.','Add the vowel','Flatten at the center and press F to add ān.','Check the tone','Stand at the other end, jump and press F in the air.','Print the strip'],
 cabinet:['Choose a window','Flatten to shade the pane. Press F when the shape clears.','Copy both shapes','Press F at the central card, then repeat with the other window.','Lower the shade','Flatten at the center and press F.','Reveal the card'],
 aqueduct:['Pick a canal','Press F at either cup.','Measure the first cup','Flatten to fill, stand to drain. Press F at the brass band.','Measure the second cup','Adjust the water to the other mark and press F.','Open the sluice'],
 sketch:['Choose a subject','Flatten left for the reef or jump right for the sail. Press F.','Sketch both views','Press F on the center page, then repeat from the opposite rail.','Flatten the pages','Flatten at the center and press F.','Close the sketchbook'],
 stagePhoto:['Secure the film','Cast a clone with G at the front left holder.','Capture the pose','Flatten left or jump right. Press F when the sleeve reaches your side.','Capture the other pose','Switch sides and posture. Press F as the sleeve comes around.','Print both frames'],
 projector:['Choose a reel','Press F on the left for the train or right for the wheel.','Thread both teeth','Flatten and press F on the near tooth. Stand and press F on the opposite one.','Turn the crank','Pass through the middle, return to your reel and press F.','Start the film'],
 archive:['Take a ticket','Press F at either tray.','Check the marks','Flatten at the matching slot. Press F as the outlines meet. Repeat opposite.','File the pair','Stand at the central slot and press F.','Close the file'],
 lattice:['Choose a direction','Press F at either front corner.','Trace the lower edge','Flatten and cross the two rear rings, starting on your side.','Return to the start','Stand up. Cross the opposite front corner, return to the start and press F.','Reveal the lattice'],
 studio:['Drive the reel','Cast a clone with G at the front left pedal.','Catch both echoes','Flatten at each earpiece. Press F as the needle enters the band.','Mix both echoes','Press F at the center microphone.','Save the recording'],
 galaxy:['Choose a ruler','Press F at either ruler to take the slider.','Read both scales','Flatten. Move left on the left scale or forward on the right. Press F at each mark.','Separate the layers','Stand at the center, jump and press F in the air.','Open the star map'],
 station:['Anchor the rope','Use G to hold the rope on the front left peg.','Shelter one corner','Flatten at either corner. Press F when the wind blows away.','Secure the other corner','Stay flat at the other peg. Press F as the wind turns away.','Set the foundation'],
 countdown:['Choose a winch','Press F at either winch to take the rope.','Catch two bands','Stand to lower the ball or flatten to brake. Press F at each brass band.','Catch the lowest band','Stay flat and press F when the pointer reaches the third band.','Light the clock'],
};
export function registerInstructions(run:WinterChapter){
 const row=steps[run.story];
 if(!row)return;
 const last=row[row.length-1],words:Record<string,string>={
   [run.spec.last]:last,[run.spec.last+' F']:last+' F',
   [run.spec.finishHelp]:'Go to the final ring and press F. '+last+'.',
   '完成最后一步':'Final step','回到上一道锁扣，可以继续放绳。':'Back at the last catch. Lower the ball again.',
   '音符已经落在谱上。':'Note recorded.','已接入，去对应滑台套准。':'Connected. Align it on the matching slider.',
   '这一侧已对准。':'Side aligned.','已接住这一组，可以读数。':'Ready to measure.','读数已经留下。':'Reading saved.',
   '已托起，去内侧的同纹槽。':'Move to the matching inner slot.','已收入一张。':'One filed.',
   '已记下图形，可以回到中央留图。':'Return to the center to copy the shape.','这一图已经留下。':'Shape saved.',
   '片齿已咬住。':'Film engaged.','已留下一段回声。':'Echo captured.','这段已经扣稳。':'Catch locked.',
   '潮纹已经亮起，跟着地上的两圈涟漪走向花心。':'Follow both ripples to the flower.',
   '两颗微光珠已经托好。':'Carrying two lights.'
 };
 run.spec.tasks.forEach(([name,instruction],i)=>{words[name]=row[i*2];words[instruction]=row[2*i+1];});
 for(let i=0;i<=4;i++){
   words['已经点亮 '+i+' 盏灯。']=i+' lights on.';
   for(let j=0;j<=2;j++)words['左岸 '+i+'/2 · 右岸 '+j+'/2']='Left '+i+'/2 · Right '+j+'/2';
 }
 addPhrases(words);
}
