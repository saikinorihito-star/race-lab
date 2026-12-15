// The approved Design 01 packs all colours into one texture. Restrict the
// leather tint to blue texels on the bridle and reins in the original pose.
export function blackTackFragment(bindPosition) {
 return `
  vec3 tackPosition = ${bindPosition};
  float bridleRegion = smoothstep(.485,.525,tackPosition.z) *
    (1.0-smoothstep(.342,.376,tackPosition.y));
  float reinHeight = .304 - .45*tackPosition.z;
  float reinRegion = smoothstep(.279,.307,tackPosition.z) *
    (1.0-smoothstep(.58,.66,tackPosition.z)) *
    (1.0-smoothstep(.022,.037,abs(tackPosition.y-reinHeight)));
  float tackBlue = diffuseColor.b-max(diffuseColor.r,diffuseColor.g);
  float tackMask = max(bridleRegion,reinRegion)*smoothstep(.009,.045,tackBlue);
  // Preserve highlights and rely on the existing normal and roughness maps.
  float leatherLight = dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.012+leatherLight*.075),tackMask);
 `;
}
