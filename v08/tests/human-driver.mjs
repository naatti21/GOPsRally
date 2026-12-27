// The test driver with a slower foot: it holds the brake and stays off it for a
// moment, as a person does, instead of tapping it on every step.
import {raceButtons} from "./circuit-driver.mjs";
export function humanButtons(hold=36){
  let brake=false, since=1e9;
  return (surface,state)=>{
    const input=raceButtons(surface,state);
    if(input.brake!==brake&&since>=hold){brake=input.brake;since=0;}
    since++;
    return {...input,brake};
  };
}
