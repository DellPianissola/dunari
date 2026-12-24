const helper = jest.requireActual<{
  default: { shouldUseNativeDriver: () => boolean };
}>('react-native/src/private/animated/NativeAnimatedHelper').default;

export const animateInJs = () =>
  jest.spyOn(helper, 'shouldUseNativeDriver').mockReturnValue(false);
