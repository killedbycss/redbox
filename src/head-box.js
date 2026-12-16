import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/addons/geometries/RoundedBoxGeometry.js';

export const boxWidth=1.25, boxHeight=1.25;
export const headCenter=new T.Vector3(-.15,2.706,-.028);
export const boxGeometry=()=>new RoundedBoxGeometry(boxWidth,boxHeight,boxWidth,4,.015);

// The joint is at the base of the skull. Preserve the offset and orientation
// of the opening box in joint space through sitting, walking and turning.
export function headMount(figure) {
  const head=figure.getObjectByName('head');
  const origin=head.worldToLocal(headCenter.clone());
  const rest=head.getWorldQuaternion(new T.Quaternion()).invert();
  return box=>{
    head.localToWorld(box.position.copy(origin));
    head.getWorldQuaternion(box.quaternion).multiply(rest);
  };
}
