// ActiveTheory Shader: contrast.glsl
// Extracted & Formatted for DDW-X Architectural Reconstruction

vec3 adjustContrast(vec3 color, float c, float m) {
	float t = 0.5 - c * 0.5;
	color.rgb = color.rgb * c + t;
	return color * m;
}
